"""
LinkAI — Service de notifications
Notifications in-app (WebSocket) + push (Firebase Admin SDK)
"""
from datetime import datetime
from bson import ObjectId
from app.config import settings

# Instance Firebase (initialisée une seule fois)
_firebase_initialized = False


def _init_firebase():
    """Initialise Firebase Admin SDK une seule fois."""
    global _firebase_initialized
    if _firebase_initialized:
        return True

    if not settings.FIREBASE_CREDENTIALS_PATH:
        print("[FCM] FIREBASE_CREDENTIALS_PATH non configuré")
        return False

    try:
        import firebase_admin
        from firebase_admin import credentials

        if not firebase_admin._apps:
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred)

        _firebase_initialized = True
        print("✅ Firebase Admin SDK initialisé")
        return True

    except FileNotFoundError:
        print(f"[FCM] Fichier credentials introuvable : {settings.FIREBASE_CREDENTIALS_PATH}")
        return False
    except Exception as e:
        print(f"[FCM] Erreur initialisation Firebase : {e}")
        return False


async def create_notification(
    db,
    recipient_id: str,
    sender_id:    str,
    notif_type:   str,
    preview_text: str,
) -> dict:
    """
    Crée une notification in-app en base
    ET l'envoie en temps réel via WebSocket.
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

    # Envoi WebSocket si connecté
    try:
        from app.websocket.manager import ws_manager
        sender = await db.users.find_one({"_id": sender_id})
        if sender:
            sender["id"] = str(sender["_id"])
            sender.pop("hashed_password", None)
        await ws_manager.send_to_user(recipient_id, {
            "type":         "notification",
            "notification": { **notif_doc, "sender": sender },
        })
    except Exception:
        pass

    return notif_doc


async def send_push_notification(
    token: str,
    title: str,
    body:  str,
    data:  dict = None,
):
    """
    Envoie une notification push via Firebase Admin SDK.
    Utilisé quand l'utilisateur est hors ligne.
    """
    if not _init_firebase():
        print(f"[FCM] Firebase non prêt — notification ignorée : {title}")
        return

    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification = messaging.Notification(
                title = title,
                body  = body,
            ),
            data    = {k: str(v) for k, v in (data or {}).items()},
            token   = token,
            android = messaging.AndroidConfig(
                priority = "high",
                notification = messaging.AndroidNotification(
                    sound        = "default",
                    icon         = "ic_notification",
                    color        = "#6C63FF",
                )
            ),
            apns = messaging.APNSConfig(
                payload = messaging.APNSPayload(
                    aps = messaging.Aps(
                        sound = "default",
                        badge = 1,
                    )
                )
            ),
        )

        response = messaging.send(message)
        print(f"[FCM] ✅ Notification envoyée : {response}")

    except Exception as e:
        print(f"[FCM] ❌ Erreur envoi : {e}")
        # Ne jamais faire crasher l'API à cause d'une notification ratée