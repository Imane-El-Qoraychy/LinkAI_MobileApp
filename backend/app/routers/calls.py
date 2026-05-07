# routers/calls.py
# Gère les appels audio/vidéo via Agora.io
#
# Flux d'un appel :
# 1. Imane initie  → POST /api/calls/initiate
# 2. Backend génère token Agora + notifie Amina via WebSocket
# 3. Les deux rejoignent le channel Agora
# 4. Appel terminé → POST /api/calls/{id}/end

import uuid
import time
from datetime import datetime
from fastapi import APIRouter, HTTPException, Depends

from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import CallInitiate, MessageOK
from app.config import settings
from app.websocket.manager import ws_manager

router = APIRouter()


# def generate_agora_token(channel: str, uid: int) -> str:
#     """
#     Génère un token Agora pour rejoindre un channel.
    
#     En développement sans certificat Agora :
#     → retourne un token factice
    
#     En production :
#     → utilise le SDK officiel agora-token
#     """
#     if not settings.AGORA_APP_ID or not settings.AGORA_APP_CERTIFICATE:
#         # Mode développement — token factice
#         print("⚠️  Agora non configuré — token de développement utilisé")
#         return f"DEV_TOKEN_{channel}_{uid}"

#     try:
#         from agora_token_builder import RtcTokenBuilder
#         expiry = int(time.time()) + settings.AGORA_TOKEN_EXPIRY_SECONDS
#         token  = RtcTokenBuilder.buildTokenWithUid(
#             settings.AGORA_APP_ID,
#             settings.AGORA_APP_CERTIFICATE,
#             channel,
#             uid,
#             1,       # role : 1 = publisher
#             expiry,
#         )
#         return token
#     except ImportError:
#         print("⚠️  agora-token non installé — token de développement utilisé")
#         return f"DEV_TOKEN_{channel}_{uid}"





def generate_agora_token(channel: str, uid: int) -> str:
    """
    Génère un vrai token Agora RTC.
    Compatible avec toutes les versions de agora-token-builder.
    """
    if not settings.AGORA_APP_ID or not settings.AGORA_APP_CERTIFICATE:
        print("⚠️  Agora non configuré — token DEV utilisé")
        return f"DEV_TOKEN_{channel}_{uid}"

    try:
        import time
        from agora_token_builder import RtcTokenBuilder

        expire = int(time.time()) + settings.AGORA_TOKEN_EXPIRY_SECONDS

        # Essai avec la nouvelle API
        try:
            token = RtcTokenBuilder.build_token_with_uid(
                settings.AGORA_APP_ID,
                settings.AGORA_APP_CERTIFICATE,
                channel,
                uid,
                1,        # role : 1 = publisher
                expire,
                expire,
            )
        except AttributeError:
            # Fallback ancienne API
            token = RtcTokenBuilder.buildTokenWithUid(
                settings.AGORA_APP_ID,
                settings.AGORA_APP_CERTIFICATE,
                channel,
                uid,
                1,
                expire,
            )

        print(f"✅ Token Agora généré pour channel : {channel}")
        return token

    except Exception as e:
        print(f"❌ Erreur génération token Agora : {e}")
        return f"DEV_TOKEN_{channel}_{uid}"



@router.post("/initiate", status_code=201)
async def initiate_call(
    data:         CallInitiate,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Initie un appel audio ou vidéo.
    
    Ce que fait cet endpoint :
    1. Vérifie que le destinataire existe
    2. Génère un channel Agora unique
    3. Génère les tokens pour les deux participants
    4. Notifie le destinataire via WebSocket
    5. Sauvegarde l'appel en base
    """

    if data.recipient_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas vous appeler vous-même."
        )

    # Vérifier que le destinataire existe
    recipient = await db.users.find_one({"_id": data.recipient_id})
    if not recipient:
        raise HTTPException(
            status_code=404,
            detail="Destinataire introuvable."
        )

    # Générer un channel unique pour cet appel
    # uuid4() génère un ID aléatoire unique
    channel_name = f"call_{uuid.uuid4().hex}"

    # UIDs numériques pour Agora (basés sur le hash de l'ID)
    initiator_uid = abs(hash(current_user["id"])) % 100000
    recipient_uid = abs(hash(data.recipient_id))  % 100000

    # Générer les tokens
    initiator_token = generate_agora_token(channel_name, initiator_uid)
    recipient_token = generate_agora_token(channel_name, recipient_uid)

    # Sauvegarder l'appel en base
    call_doc = {
        "_id":           str(uuid.uuid4()),
        "initiator_id":  current_user["id"],
        "recipient_id":  data.recipient_id,
        "call_type":     data.call_type,
        "status":        "ongoing",
        "agora_channel": channel_name,
        "agora_app_id":  settings.AGORA_APP_ID or "DEV_APP_ID",
        "duration_seconds": 0,
        "created_at":    datetime.utcnow(),
        "ended_at":      None,
    }
    await db.calls.insert_one(call_doc)

    # Notifier le destinataire via WebSocket
    recipient["id"] = str(recipient["_id"])
    notification = {
        "type":          "incoming_call",
        "call_id":       call_doc["_id"],
        "call_type":     data.call_type,
        "agora_channel": channel_name,
        "agora_token":   recipient_token,
        "agora_app_id":  call_doc["agora_app_id"],
        "caller": {
            "id":           current_user["id"],
            "display_name": current_user.get("display_name", ""),
            "avatar_url":   current_user.get("avatar_url", ""),
        }
    }

    delivered = await ws_manager.send_to_user(
        data.recipient_id, notification
    )

    if not delivered:
        print(f"⚠️  {data.recipient_id} hors ligne — appel manqué")

    # Retourner les infos à l'appelant
    return {
        "id":            call_doc["_id"],
        "call_type":     data.call_type,
        "agora_channel": channel_name,
        "agora_token":   initiator_token,
        "agora_app_id":  call_doc["agora_app_id"],
        "status":        "ongoing",
        "recipient":     recipient,
        "notified":      delivered,
    }


@router.post("/{call_id}/end", response_model=MessageOK)
async def end_call(
    call_id:      str,
    data:         dict,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Termine un appel.
    Met à jour le statut et la durée en base.
    Notifie l'autre participant.
    """
    call = await db.calls.find_one({"_id": call_id})
    if not call:
        raise HTTPException(
            status_code=404,
            detail="Appel introuvable."
        )

    # Vérifier que l'utilisateur fait partie de l'appel
    if current_user["id"] not in [call["initiator_id"], call["recipient_id"]]:
        raise HTTPException(
            status_code=403,
            detail="Accès refusé."
        )

    duration = data.get("duration_seconds", 0)

    # Mettre à jour l'appel
    await db.calls.update_one(
        {"_id": call_id},
        {"$set": {
            "status":           "ended",
            "duration_seconds": duration,
            "ended_at":         datetime.utcnow(),
        }}
    )

    # Notifier l'autre participant
    other_id = (
        call["recipient_id"]
        if current_user["id"] == call["initiator_id"]
        else call["initiator_id"]
    )
    await ws_manager.send_to_user(other_id, {
        "type":    "call_ended",
        "call_id": call_id,
    })

    return MessageOK(message="Appel terminé.")


@router.get("/history")
async def call_history(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """Historique des appels de l'utilisateur."""
    calls = []
    async for call in db.calls.find({
        "$or": [
            {"initiator_id": current_user["id"]},
            {"recipient_id": current_user["id"]},
        ]
    }).sort("created_at", -1).limit(50):
        call["id"] = str(call["_id"])
        calls.append(call)
    return calls