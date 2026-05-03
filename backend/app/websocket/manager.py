# websocket/manager.py
# Gère toutes les connexions WebSocket en temps réel
#
# Ce fichier gère :
# - Les connexions/déconnexions des utilisateurs
# - L'envoi de messages en temps réel
# - L'indicateur "en train d'écrire"
# - Le statut en ligne/hors ligne
# - Le signaling des appels (notifier l'appelé)

import json
from datetime import datetime
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from bson import ObjectId

from app.middleware.auth import extract_user_id_from_ws_token
from app.database import get_db

router = APIRouter()


class WebSocketManager:
    """
    Gestionnaire central de toutes les connexions WebSocket.
    
    Structure des connexions :
    {
        "user_id_1": WebSocket,
        "user_id_2": WebSocket,
    }
    
    Un utilisateur = une connexion WebSocket.
    """

    def __init__(self):
        # Dictionnaire : user_id → WebSocket
        self.connections: dict = {}

    async def connect(self, websocket: WebSocket, user_id: str):
        """
        Accepte et enregistre une nouvelle connexion.
        Appelé quand un utilisateur ouvre l'application.
        """
        await websocket.accept()
        self.connections[user_id] = websocket
        print(f"🟢 Connecté : {user_id} ({len(self.connections)} en ligne)")

    def disconnect(self, user_id: str):
        """
        Supprime la connexion d'un utilisateur.
        Appelé quand l'utilisateur ferme l'application.
        """
        if user_id in self.connections:
            del self.connections[user_id]
        print(f"🔴 Déconnecté : {user_id} ({len(self.connections)} en ligne)")

    def is_online(self, user_id: str) -> bool:
        """Vérifie si un utilisateur est connecté."""
        return user_id in self.connections

    async def send_to_user(self, user_id: str, data: dict) -> bool:
        """
        Envoie un message JSON à un utilisateur spécifique.
        Retourne True si livré, False si hors ligne.
        """
        if user_id not in self.connections:
            return False

        try:
            websocket = self.connections[user_id]
            await websocket.send_text(json.dumps(data, default=str))
            return True
        except Exception:
            # Connexion morte → nettoyer
            self.disconnect(user_id)
            return False


# Instance globale — partagée dans toute l'application
ws_manager = WebSocketManager()


# ════════════════════════════════════════════════════════════
# ENDPOINT WEBSOCKET
# ════════════════════════════════════════════════════════════

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token:     str = Query(...),
):
    """
    Point d'entrée WebSocket.
    
    Connexion : ws://localhost:8000/ws?token=eyJ...
    
    Le token JWT est passé en query param car les WebSockets
    ne supportent pas les headers Authorization comme HTTP.
    
    Types de messages gérés :
    - chat_message  → nouveau message texte
    - typing        → indicateur de frappe
    - message_read  → accusé de lecture
    - ping          → keepalive (connexion maintenue)
    """

    # ── Authentification ─────────────────────────────────────
    user_id = extract_user_id_from_ws_token(token)
    if not user_id:
        await websocket.close(code=4001)
        return

    db = get_db()

    # ── Connexion ────────────────────────────────────────────
    await ws_manager.connect(websocket, user_id)

    # Mettre l'utilisateur en ligne
    await db.users.update_one(
        {"_id": user_id},
        {"$set": {"is_online": True}}
    )

    # Notifier les contacts que cet utilisateur est en ligne
    await notify_presence(user_id, True, db)

    try:
        # ── Boucle principale ─────────────────────────────────
        # Écoute en permanence les messages entrants
        while True:
            raw  = await websocket.receive_text()

            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")

            # ── Dispatcher ────────────────────────────────────
            # Selon le type de message → appelle la bonne fonction
            if msg_type == "chat_message":
                await handle_chat_message(data, user_id, db)

            elif msg_type == "typing":
                await handle_typing(data, user_id)

            elif msg_type == "message_read":
                await handle_message_read(data, user_id, db)

            elif msg_type == "ping":
                # Répondre au ping pour maintenir la connexion
                await websocket.send_text(json.dumps({"type": "pong"}))

    except WebSocketDisconnect:
        # ── Déconnexion ───────────────────────────────────────
        ws_manager.disconnect(user_id)
        await db.users.update_one(
            {"_id": user_id},
            {"$set": {"is_online": False}}
        )
        await notify_presence(user_id, False, db)


# ════════════════════════════════════════════════════════════
# HANDLERS — Une fonction par type de message
# ════════════════════════════════════════════════════════════

async def handle_chat_message(data: dict, sender_id: str, db):
    """
    Traite un nouveau message de chat.
    
    Message entrant (depuis le téléphone) :
    {
        "type":            "chat_message",
        "conversation_id": "abc123",
        "msg_type":        "text",
        "content":         "Salut !"
    }
    """
    conversation_id = data.get("conversation_id")
    msg_type        = data.get("msg_type", "text")
    content         = data.get("content", "")
    media_url       = data.get("media_url")

    if not conversation_id:
        return

    # Vérifier que l'expéditeur appartient à la conversation
    conv = await db.conversations.find_one({"_id": conversation_id})
    if not conv or sender_id not in conv["participants"]:
        return

    # Sauvegarder le message en base
    msg_doc = {
        "_id":             str(ObjectId()),
        "conversation_id": conversation_id,
        "sender_id":       sender_id,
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
        if p != sender_id
    )

    # Mettre à jour la conversation
    await db.conversations.update_one(
        {"_id": conversation_id},
        {
            "$set": {
                "last_message": {
                    "text":      content or f"[{msg_type}]",
                    "sender_id": sender_id,
                },
                "updated_at": datetime.utcnow(),
            },
            "$inc": {f"unread_counts.{other_id}": 1}
        }
    )

    # Récupérer les infos de l'expéditeur
    sender = await db.users.find_one({"_id": sender_id})
    if sender:
        sender["id"] = str(sender["_id"])
        sender.pop("hashed_password", None)

    # Payload à envoyer
    message_payload = {
        "type": "new_message",
        "message": {
            **msg_doc,
            "id":     msg_doc["_id"],
            "sender": sender,
        }
    }

    # Livrer au destinataire en temps réel
    delivered = await ws_manager.send_to_user(other_id, message_payload)

    # Confirmer à l'expéditeur
    await ws_manager.send_to_user(sender_id, {
        "type":       "message_sent",
        "message_id": msg_doc["_id"],
        "status":     "delivered" if delivered else "sent",
    })

    # Mettre à jour le statut si livré
    if delivered:
        await db.messages.update_one(
            {"_id": msg_doc["_id"]},
            {"$set": {"status": "delivered"}}
        )


async def handle_typing(data: dict, sender_id: str):
    """
    Relaie l'indicateur de frappe au destinataire.
    
    Message entrant :
    {
        "type":            "typing",
        "conversation_id": "abc123",
        "recipient_id":    "id_amina",
        "is_typing":       true
    }
    """
    recipient_id    = data.get("recipient_id")
    conversation_id = data.get("conversation_id")
    is_typing       = data.get("is_typing", True)

    if recipient_id:
        await ws_manager.send_to_user(recipient_id, {
            "type":            "typing",
            "conversation_id": conversation_id,
            "sender_id":       sender_id,
            "is_typing":       is_typing,
        })


async def handle_message_read(data: dict, reader_id: str, db):
    """
    Marque les messages comme lus et notifie l'expéditeur.
    
    Message entrant :
    {
        "type":            "message_read",
        "conversation_id": "abc123"
    }
    """
    conversation_id = data.get("conversation_id")
    if not conversation_id:
        return

    # Marquer les messages reçus comme lus
    async for msg in db.messages.find({
        "conversation_id": conversation_id,
        "sender_id":       {"$ne": reader_id},
    }):
        if msg.get("status") != "read":
            await db.messages.update_one(
                {"_id": msg["_id"]},
                {"$set": {"status": "read"}}
            )

    # Notifier l'expéditeur
    conv = await db.conversations.find_one({"_id": conversation_id})
    if conv:
        other_id = next(
            p for p in conv["participants"]
            if p != reader_id
        )
        await ws_manager.send_to_user(other_id, {
            "type":            "messages_read",
            "conversation_id": conversation_id,
            "reader_id":       reader_id,
        })


async def notify_presence(user_id: str, is_online: bool, db):
    """
    Notifie les contacts du changement de statut en ligne.
    Appelé à la connexion et déconnexion WebSocket.
    """
    # Trouver les abonnés de cet utilisateur
    async for follow in db.follows.find({
        "following_id": user_id,
        "status":       "accepted"
    }):
        follower_id = follow["follower_id"]
        if ws_manager.is_online(follower_id):
            await ws_manager.send_to_user(follower_id, {
                "type":      "presence",
                "user_id":   user_id,
                "is_online": is_online,
            })