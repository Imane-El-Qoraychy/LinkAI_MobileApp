# routers/messages.py
# Gère les conversations et l'historique des messages
# Le temps réel passe par WebSocket (websocket/manager.py)
from app.config import settings
from groq import Groq
from datetime import datetime
from typing import List
from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from fastapi import UploadFile, File, Form
from app.services.cloudinary_service import upload_image, upload_audio

from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import MessageOK
from app.websocket.manager import ws_manager

router = APIRouter()

def clean_user(user: dict) -> dict:
    """Retire les champs sensibles avant de retourner un utilisateur."""
    if not user:
        return user
    sensitive = ["hashed_password", "email"]
    return {k: v for k, v in user.items() if k not in sensitive}

# ── Helper ───────────────────────────────────────────────────
async def get_or_create_conversation(
    user_a: str,
    user_b: str,
    db
) -> dict:
    """
    Retourne la conversation existante entre deux utilisateurs.
    Si elle n'existe pas → la crée.
    
    Pourquoi cette logique ?
    → On ne veut pas 10 conversations entre les mêmes personnes.
    → Une seule conversation par paire d'utilisateurs.
    """
    # Chercher dans les deux sens
    # (peu importe qui a initié la conversation)
    conv = await db.conversations.find_one({
        "participants": {"$all": [user_a, user_b]}
    })

    if conv:
        return conv

    # Créer la conversation
    conv_doc = {
        "_id":          str(ObjectId()),
        "participants": [user_a, user_b],
        "last_message": None,
        "unread_counts": {
            user_a: 0,
            user_b: 0
        },
        "updated_at":   datetime.utcnow(),
        "created_at":   datetime.utcnow(),
    }
    await db.conversations.insert_one(conv_doc)
    return conv_doc


async def serialize_conversation(
    conv: dict,
    current_user_id: str,
    db
) -> dict:
    """
    Enrichit une conversation avec les infos de l'autre utilisateur.
    """
    # Trouver l'autre participant
    other_id = next(
        p for p in conv["participants"]
        if p != current_user_id
    )
    other = await db.users.find_one({"_id": other_id})
    if other:
        other["id"] = str(other["_id"])

    return {
        "id":           str(conv["_id"]),
        "other_user":   other,
        "last_message": conv.get("last_message"),
        "unread_count": conv.get("unread_counts", {}).get(current_user_id, 0),
        "updated_at":   conv["updated_at"],
    }


# ════════════════════════════════════════════════════════════
# CONVERSATIONS
# ════════════════════════════════════════════════════════════

@router.get("/conversations")
async def list_conversations(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """
    Liste toutes les conversations de l'utilisateur.
    Triées par activité (plus récente en premier).
    """
    conversations = []

    async for conv in db.conversations.find(
        {"participants": current_user["id"]}
    ).sort("updated_at", -1):

        serialized = await serialize_conversation(
            conv, current_user["id"], db
        )
        conversations.append(serialized)

    return conversations


@router.post("/conversations/{user_id}/start")
async def start_conversation(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Démarre ou récupère une conversation avec un utilisateur.
    Appelé quand on clique sur "Message" sur le profil de quelqu'un.
    """
    if user_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="Impossible de créer une conversation avec soi-même."
        )

    target = await db.users.find_one({"_id": user_id})
    if not target:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable."
        )

    conv = await get_or_create_conversation(
        current_user["id"], user_id, db
    )

    target["id"] = str(target["_id"])

    return {
        "id":           str(conv["_id"]),
        "other_user":   target,
        "last_message": conv.get("last_message"),
        "unread_count": 0,
        "updated_at":   conv["updated_at"],
    }


# ════════════════════════════════════════════════════════════
# MESSAGES
# ════════════════════════════════════════════════════════════

@router.get("/conversations/{conversation_id}/messages")
async def get_messages(
    conversation_id: str,
    current_user     = Depends(get_current_user),
    db               = Depends(get_db),
):
    """
    Retourne l'historique des messages d'une conversation.
    Marque automatiquement les messages comme lus.
    """
    # Vérifier que l'utilisateur appartient à la conversation
    conv = await db.conversations.find_one({"_id": conversation_id})
    if not conv or current_user["id"] not in conv["participants"]:
        raise HTTPException(
            status_code=403,
            detail="Accès refusé à cette conversation."
        )

    # Marquer les messages reçus comme lus
    async for msg in db.messages.find({
        "conversation_id": conversation_id,
        "sender_id":       {"$ne": current_user["id"]},
    }):
        if msg.get("status") != "read":
            await db.messages.update_one(
                {"_id": msg["_id"]},
                {"$set": {"status": "read"}}
            )

    # Remettre le compteur non-lus à 0
    await db.conversations.update_one(
        {"_id": conversation_id},
        {"$set": {
            f"unread_counts.{current_user['id']}": 0
        }}
    )

    # Récupérer les messages triés par date
    messages = []
    async for msg in db.messages.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1):

        sender = await db.users.find_one({"_id": msg["sender_id"]})
        if sender:
            sender["id"] = str(sender["_id"])

        msg["id"]     = str(msg["_id"])
        msg["sender"] = clean_user(sender)
        messages.append(msg)

    return messages

@router.post("/upload-media")
async def upload_message_media(
    file:       UploadFile = File(...),
    media_type: str        = Form(...),
    current_user            = Depends(get_current_user),
    db                      = Depends(get_db),
):
    """
    Upload un média pour un message (image ou vocal).
    Retourne l'URL Cloudinary.
    """
    contents = await file.read()

    if media_type == "image":
        url = await upload_image(contents, folder="chat_media")
    elif media_type == "audio":
        url = await upload_audio(contents, folder="voice_messages")
    else:
        raise HTTPException(status_code=400, detail="Type invalide.")

    return {"media_url": url, "media_type": media_type}

@router.post("/conversations/{conversation_id}/messages",
             status_code=201)
async def send_message(
    conversation_id: str,
    data:            dict,
    current_user     = Depends(get_current_user),
    db               = Depends(get_db),

    
):
    """
    Envoie un message REST (sans WebSocket).
    
    Pour le temps réel on utilisera WebSocket.
    Cet endpoint sert de fallback et pour les tests.
    
    Body attendu :
    {
        "msg_type": "text",
        "content":  "Salut !"
    }
    """
    # Vérifier l'accès
    conv = await db.conversations.find_one({"_id": conversation_id})
    if not conv or current_user["id"] not in conv["participants"]:
        raise HTTPException(
            status_code=403,
            detail="Accès refusé."
        )

    msg_type = data.get("msg_type", "text")
    content  = data.get("content", "")
    media_url = data.get("media_url")

    # Créer le message
    msg_doc = {
        "_id":             str(ObjectId()),
        "conversation_id": conversation_id,
        "sender_id":       current_user["id"],
        "msg_type":        msg_type,
        "content":         content,
        "media_url":       media_url,
        "status":          "sent",
        "created_at":      datetime.utcnow(),
    }
    await db.messages.insert_one(msg_doc)

    # Trouver l'autre participant
    other_id = next(
        p for p in conv["participants"]
        if p != current_user["id"]
    )

    # Mettre à jour la conversation
    await db.conversations.update_one(
        {"_id": conversation_id},
        {
            "$set": {
                "last_message": {
                    "text":      content or f"[{msg_type}]",
                    "sender_id": current_user["id"],
                    "created_at": msg_doc["created_at"],
                },
                "updated_at": datetime.utcnow(),
            },
            "$inc": {
                f"unread_counts.{other_id}": 1
            }
        }
    )

    msg_doc["id"]     = msg_doc["_id"]
    msg_doc["sender"] = clean_user(current_user)

    other_id = next(
        p for p in conv["participants"]
        if p != current_user["id"]
    )

    sender_data = dict(current_user)
    sender_data.pop("hashed_password", None)

    delivered = await ws_manager.send_to_user(other_id, {
        "type":    "new_message",
        "message": {
            **msg_doc,
            "id":     msg_doc["_id"],
            "sender": sender_data,
        }
    })
    print(f"[WS] Message livré à {other_id} : {delivered}")
    
    return msg_doc

@router.delete("/messages/{message_id}", response_model=MessageOK)
async def delete_message(
    message_id:   str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Supprime un message.
    - Seul l'expéditeur peut supprimer son message
    - Si le message a un média → suppression Cloudinary
    - Met à jour last_message de la conversation
    - Notifie l'autre participant via WebSocket
    """
    msg = await db.messages.find_one({"_id": message_id})
    if not msg:
        raise HTTPException(status_code=404, detail="Message introuvable.")
    if msg["sender_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    # Supprimer le média Cloudinary si existant
    if msg.get("media_url"):
        try:
            from app.services.cloudinary_service import delete_media
            public_id = msg["media_url"].split("/")[-1].split(".")[0]
            folder    = "linkai/chat_media"
            await delete_media(f"{folder}/{public_id}")
        except Exception:
            pass

    await db.messages.delete_one({"_id": message_id})

    # Mettre à jour last_message de la conversation
    conv = await db.conversations.find_one({"_id": msg["conversation_id"]})
    if conv:
        # Chercher le nouveau dernier message
        last = None
        async for m in db.messages.find(
            {"conversation_id": msg["conversation_id"]}
        ).sort("created_at", -1).limit(1):
            last = m

        await db.conversations.update_one(
            {"_id": msg["conversation_id"]},
            {"$set": {
                "last_message": {
                    "text":      last["content"] if last else "",
                    "sender_id": last["sender_id"] if last else "",
                } if last else None
            }}
        )

        # Notifier l'autre participant
        from app.websocket.manager import ws_manager
        other_id = next(
            p for p in conv["participants"]
            if p != current_user["id"]
        )
        await ws_manager.send_to_user(other_id, {
            "type":            "message_deleted",
            "message_id":      message_id,
            "conversation_id": msg["conversation_id"],
        })

    return MessageOK(message="Message supprimé.")


@router.delete("/conversations/{conversation_id}", response_model=MessageOK)
async def delete_conversation(
    conversation_id: str,
    current_user     = Depends(get_current_user),
    db               = Depends(get_db),
):
    """
    Supprime une conversation + tous ses messages + médias associés.
    """
    conv = await db.conversations.find_one({"_id": conversation_id})
    if not conv or current_user["id"] not in conv["participants"]:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    # Supprimer les médias des messages
    async for msg in db.messages.find({
        "conversation_id": conversation_id,
        "media_url":       {"$ne": None},
    }):
        try:
            from app.services.cloudinary_service import delete_media
            public_id = msg["media_url"].split("/")[-1].split(".")[0]
            await delete_media(f"linkai/chat_media/{public_id}")
        except Exception:
            pass

    # Supprimer tous les messages
    await db.messages.delete_many({"conversation_id": conversation_id})

    # Supprimer la conversation
    await db.conversations.delete_one({"_id": conversation_id})

    # Notifier l'autre participant
    from app.websocket.manager import ws_manager
    other_id = next(
        p for p in conv["participants"]
        if p != current_user["id"]
    )
    await ws_manager.send_to_user(other_id, {
        "type":            "conversation_deleted",
        "conversation_id": conversation_id,
    })
    return MessageOK(message="Conversation supprimée.")

@router.post("/ai/chat")
async def ai_chat(
    data: dict,
    current_user=Depends(get_current_user),
    db=Depends(get_db),
):
    print("GROQ KEY =", settings.GROQ_API_KEY)
    user_message = data.get("message", "")
    history      = data.get("history", [])

    if not user_message:
        raise HTTPException(status_code=400, detail="Message vide.")


    api_key = settings.GROQ_API_KEY
    print("GROQ KEY =", api_key)
    if not api_key:
        return {"response": "🤖 GROQ_API_KEY manquante dans .env"}

    try:
        from groq import Groq

        client = Groq(api_key=api_key)

        # Construire les messages pour l'API
        messages = [
            {
                "role":    "system",
                "content": f"Tu es un assistant IA intégré dans LinkAI, une app de réseau social. Réponds en français, de façon utile et concise. L'utilisateur s'appelle {current_user.get('display_name', 'utilisateur')}.",
            }
        ]

        # Ajouter l'historique (max 10 messages)
        for h in history[-10:]:
            if h["role"] in ["user", "assistant"]:
                messages.append({
                    "role":    h["role"],
                    "content": h["content"],
                })

        # Ajouter le message actuel
        messages.append({"role": "user", "content": user_message})

        response = client.chat.completions.create(
            model    = "llama-3.1-8b-instant",   # Gratuit et rapide
            messages = messages,
            max_tokens = 1024,
        )

        reply = response.choices[0].message.content
        print(f"[AI] ✅ Groq OK ({len(reply)} chars)")
        return {"response": reply}

    except Exception as e:
        print(f"[AI] ❌ Erreur Groq : {type(e).__name__}: {e}")
        return {"response": f"🤖 Erreur : {str(e)[:100]}"}

@router.post("/messages/{message_id}/react")
async def react_to_message(
    message_id:   str,
    data:         dict,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Ajouter/modifier/supprimer une réaction sur un message."""
    emoji = data.get("emoji", "")
    if not emoji:
        raise HTTPException(status_code=400, detail="Emoji requis.")

    msg = await db.messages.find_one({"_id": message_id})
    if not msg:
        raise HTTPException(status_code=404, detail="Message introuvable.")

    reactions = msg.get("reactions", {})
    user_id   = current_user["id"]

    if reactions.get(user_id) == emoji:
        # Même emoji → supprimer
        reactions.pop(user_id, None)
    else:
        reactions[user_id] = emoji

    await db.messages.update_one(
        {"_id": message_id},
        {"$set": {"reactions": reactions}}
    )

    # Notifier l'autre participant
    from app.websocket.manager import ws_manager
    conv = await db.conversations.find_one({"_id": msg["conversation_id"]})
    if conv:
        other_id = next(
            p for p in conv["participants"]
            if p != user_id
        )
        await ws_manager.send_to_user(other_id, {
            "type":       "message_reaction",
            "message_id": message_id,
            "reactions":  reactions,
            "user_id":    user_id,
            "emoji":      emoji,
        })

    return {"reactions": reactions, "message_id": message_id}   