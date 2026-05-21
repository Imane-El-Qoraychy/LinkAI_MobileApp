"""
LinkAI — Service de notifications complet
"""
from datetime import datetime
from bson import ObjectId
from app.config import settings

_firebase_initialized = False


def _init_firebase():
    global _firebase_initialized
    if _firebase_initialized:
        return True
    if not settings.FIREBASE_CREDENTIALS_PATH:
        return False
    try:
        import firebase_admin
        from firebase_admin import credentials
        if not firebase_admin._apps:
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred)
        _firebase_initialized = True
        return True
    except Exception as e:
        print(f"[FCM] Init error: {e}")
        return False


# ── Textes des notifications ─────────────────────────────
NOTIF_TEXTS = {
    "like":           lambda s: f"{s} a aimé votre publication.",
    "comment":        lambda s, t="": f"{s} a commenté : {t[:40]}",
    "reply":          lambda s: f"{s} a répondu à votre commentaire.",
    "mention":        lambda s: f"{s} vous a mentionné.",
    "follow":         lambda s: f"{s} a commencé à vous suivre.",
    "follow_accept":  lambda s: f"{s} a accepté votre demande.",
    "message":        lambda s, t="": f"{s} : {t[:40]}",
    "voice_message":  lambda s: f"{s} vous a envoyé un vocal 🎤",
    "image_message":  lambda s: f"{s} vous a envoyé une image 📷",
    "call_incoming":  lambda s, t="audio": f"{s} vous appelle {'📞' if t=='audio' else '📹'}",
    "call_missed":    lambda s, t="audio": f"Appel manqué de {s}",
    "call_declined":  lambda s: f"{s} a refusé l'appel.",
    "call_ended":     lambda s: f"Appel terminé avec {s}.",
}

NOTIF_ICONS = {
    "like":          "heart",
    "comment":       "chatbubble",
    "reply":         "chatbubble",
    "mention":       "at",
    "follow":        "person-add",
    "follow_accept": "person-circle",
    "message":       "chatbubbles",
    "voice_message": "mic",
    "image_message": "image",
    "call_incoming": "call",
    "call_missed":   "call",
    "call_declined": "call",
    "call_ended":    "call",
}


async def create_notification(
    db,
    recipient_id:    str,
    sender_id:       str,
    notif_type:      str,
    preview_text:    str  = "",
    post_id:         str  = None,
    conversation_id: str  = None,
    call_id:         str  = None,
):
    """
    Crée une notification en base + envoie via WS + push si hors ligne.
    """
    if recipient_id == sender_id:
        return  # Pas de notification à soi-même

    notif_doc = {
        "_id":             str(ObjectId()),
        "recipient_id":    recipient_id,
        "sender_id":       sender_id,
        "notif_type":      notif_type,
        "preview_text":    preview_text,
        "is_read":         False,
        "post_id":         post_id,
        "conversation_id": conversation_id,
        "call_id":         call_id,
        "created_at":      datetime.utcnow(),
    }
    await db.notifications.insert_one(notif_doc)

    # Envoi WebSocket
    delivered = False
    try:
        from app.websocket.manager import ws_manager
        sender = await db.users.find_one({"_id": sender_id})
        if sender:
            sender["id"] = str(sender["_id"])
            sender.pop("hashed_password", None)

        delivered = await ws_manager.send_to_user(recipient_id, {
            "type":         "notification",
            "notification": {**notif_doc, "sender": sender},
        })
    except Exception:
        pass

    # Push si hors ligne
    if not delivered:
        recipient = await db.users.find_one({"_id": recipient_id})
        if recipient and recipient.get("fcm_token"):
            sender_name = sender.get("display_name", "Quelqu'un") if sender else "Quelqu'un"
            try:
                text_fn = NOTIF_TEXTS.get(notif_type)
                body    = text_fn(sender_name) if text_fn else preview_text
            except Exception:
                body = preview_text

            await send_push_notification(
                token = recipient["fcm_token"],
                title = "LinkAI",
                body  = body,
                data  = {
                    "type":            notif_type,
                    "post_id":         post_id         or "",
                    "conversation_id": conversation_id or "",
                    "call_id":         call_id         or "",
                    "sender_id":       sender_id,
                },
            )

    return notif_doc


async def send_push_notification(
    token: str,
    title: str,
    body:  str,
    data:  dict = None,
):
    if not _init_firebase():
        print(f"[FCM] Non configuré — push ignorée")
        return
    try:
        from firebase_admin import messaging
        message = messaging.Message(
            notification = messaging.Notification(title=title, body=body),
            data         = {k: str(v) for k, v in (data or {}).items()},
            token        = token,
            android      = messaging.AndroidConfig(priority="high"),
        )
        messaging.send(message)
        print(f"[FCM] ✅ Push envoyée")
    except Exception as e:
        print(f"[FCM] ❌ Erreur: {e}")