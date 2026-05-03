# routers/notifications.py
# Gère les notifications in-app

from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends
from bson import ObjectId

from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import MessageOK

router = APIRouter()


# ── Helper ───────────────────────────────────────────────────
async def create_notification(
    db,
    recipient_id: str,
    sender_id:    str,
    notif_type:   str,
    preview_text: str,
):
    """
    Crée une notification en base ET l'envoie en temps réel.
    
    Appelé depuis d'autres routers :
    - posts.py   → like, commentaire
    - users.py   → follow
    - messages.py → nouveau message
    - calls.py   → appel entrant
    
    Types : "like", "comment", "follow", "message", "call"
    """
    notif_doc = {
        "_id":          str(ObjectId()),
        "recipient_id": recipient_id,
        "sender_id":    sender_id,
        "notif_type":   notif_type,
        "preview_text": preview_text,
        "is_read":      False,
        "created_at":   datetime.utcnow(),
    }
    await db.notifications.insert_one(notif_doc)

    # Envoyer en temps réel via WebSocket si connecté
    try:
        from app.websocket.manager import ws_manager
        sender = await db.users.find_one({"_id": sender_id})
        if sender:
            sender["id"] = str(sender["_id"])
            sender.pop("hashed_password", None)

        await ws_manager.send_to_user(recipient_id, {
            "type": "notification",
            "notification": {
                **notif_doc,
                "sender": sender,
            }
        })
    except Exception:
        pass  # Ne jamais bloquer si WS échoue

    return notif_doc


# ════════════════════════════════════════════════════════════
# ENDPOINTS
# ════════════════════════════════════════════════════════════

@router.get("/")
async def get_notifications(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """
    Retourne les 50 dernières notifications.
    Triées par date (plus récente en premier).
    """
    notifications = []

    async for notif in db.notifications.find(
        {"recipient_id": current_user["id"]}
    ).sort("created_at", -1).limit(50):

        # Enrichir avec les infos de l'expéditeur
        sender = await db.users.find_one({"_id": notif["sender_id"]})
        if sender:
            sender["id"] = str(sender["_id"])
            sender.pop("hashed_password", None)

        notif["id"]     = str(notif["_id"])
        notif["sender"] = sender
        notifications.append(notif)

    return notifications


@router.get("/unread-count")
async def get_unread_count(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """
    Retourne le nombre de notifications non lues.
    Utilisé pour afficher le badge sur l'icône.
    """
    count = 0
    async for notif in db.notifications.find({
        "recipient_id": current_user["id"],
        "is_read":      False,
    }):
        count += 1

    return {"unread_count": count}


@router.post("/mark-all-read", response_model=MessageOK)
async def mark_all_read(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """Marque toutes les notifications comme lues."""
    async for notif in db.notifications.find({
        "recipient_id": current_user["id"],
        "is_read":      False,
    }):
        await db.notifications.update_one(
            {"_id": notif["_id"]},
            {"$set": {"is_read": True}}
        )

    return MessageOK(message="Toutes les notifications marquées comme lues.")


@router.delete("/{notif_id}", response_model=MessageOK)
async def delete_notification(
    notif_id:     str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Supprime une notification."""
    await db.notifications.delete_one({
        "_id":          notif_id,
        "recipient_id": current_user["id"],
    })
    return MessageOK(message="Notification supprimée.")