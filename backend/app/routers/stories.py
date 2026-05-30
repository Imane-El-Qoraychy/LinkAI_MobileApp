"""
LinkAI — Stories éphémères améliorées
- TTL 24h automatique (MongoDB index)
- Vues sans compter l'auteur
- Réactions sur stories
- Réponse privée à une story
"""
import uuid
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import MessageOK
from app.services.cloudinary_service import upload_image, upload_video

router = APIRouter()
STORY_TTL_HOURS = 24

REACTIONS = ["❤️", "🔥", "😮", "😂", "👏", "💜"]


@router.get("/")
async def get_stories(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    expires_after = datetime.utcnow() - timedelta(hours=STORY_TTL_HOURS)

    following_ids = []
    async for f in db.follows.find({
        "follower_id": current_user["id"],
        "status":      "accepted",
    }):
        following_ids.append(f["following_id"])

    allowed_ids = following_ids + [current_user["id"]]

    stories_by_user: dict = {}

    async for story in db.stories.find({
        "author_id":  {"$in": allowed_ids},
        "created_at": {"$gte": expires_after},
    }).sort("created_at", -1):

        author_id = story["author_id"]

        if author_id not in stories_by_user:
            author = await db.users.find_one({"_id": author_id})
            if author:
                author["id"] = str(author["_id"])
                author.pop("hashed_password", None)
            stories_by_user[author_id] = {
                "author":     author,
                "stories":    [],
                "has_unseen": False,
            }

        seen = await db.story_views.find_one({
            "story_id":  str(story["_id"]),
            "viewer_id": current_user["id"],
        })

        # Réactions sur cette story
        reactions = []
        async for r in db.story_reactions.find({"story_id": str(story["_id"])}):
            reactor = await db.users.find_one({"_id": r["user_id"]})
            if reactor:
                reactions.append({
                    "emoji":    r["emoji"],
                    "user_id":  r["user_id"],
                    "username": reactor.get("display_name", ""),
                })

        story["id"]        = str(story["_id"])
        story["is_seen"]   = bool(seen)
        story["reactions"] = reactions

        # Mon emoji si j'ai réagi
        my_reaction = await db.story_reactions.find_one({
            "story_id": str(story["_id"]),
            "user_id":  current_user["id"],
        })
        story["my_reaction"] = my_reaction["emoji"] if my_reaction else None

        if not seen and author_id != current_user["id"]:
            stories_by_user[author_id]["has_unseen"] = True

        stories_by_user[author_id]["stories"].append(story)

    result = list(stories_by_user.values())
    result.sort(key=lambda x: (
        x["author"]["id"] != current_user["id"],
        not x["has_unseen"],
    ))

    return result


@router.post("/", status_code=201)
async def create_story(
    file:          UploadFile = File(...),
    media_type:    str        = Form("image"),
    caption:       str        = Form(""),
    text_overlay:  str        = Form(""),    # ← texte sur la story
    text_color:    str        = Form("#FFFFFF"),
    text_position: str        = Form("center"),
    current_user               = Depends(get_current_user),
    db                         = Depends(get_db),
):
    contents  = await file.read()
    media_url = await upload_image(contents, folder="stories") \
                if media_type == "image" \
                else (await upload_video(contents, folder="stories"))[0]

    story_doc = {
        "_id":           str(uuid.uuid4()),
        "author_id":     current_user["id"],
        "media_type":    media_type,
        "media_url":     media_url,
        "caption":       caption,
        "text_overlay":  text_overlay,
        "text_color":    text_color,
        "text_position": text_position,
        "views_count":   0,
        "created_at":    datetime.utcnow(),
        "expires_at":    datetime.utcnow() + timedelta(hours=STORY_TTL_HOURS),
    }
    await db.stories.insert_one(story_doc)
    return {**story_doc, "id": story_doc["_id"]}

@router.post("/{story_id}/view", response_model=MessageOK)
async def view_story(
    story_id:     str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    story = await db.stories.find_one({"_id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story introuvable.")

    existing = await db.story_views.find_one({
        "story_id":  story_id,
        "viewer_id": current_user["id"],
    })

    if not existing:
        await db.story_views.insert_one({
            "_id":       str(uuid.uuid4()),
            "story_id":  story_id,
            "viewer_id": current_user["id"],
            "viewed_at": datetime.utcnow(),
        })

        # Ne pas compter l'auteur dans les vues
        if story["author_id"] != current_user["id"]:
            await db.stories.update_one(
                {"_id": story_id},
                {"$inc": {"views_count": 1}}
            )

    return MessageOK(message="Story vue.")


@router.post("/{story_id}/react", response_model=MessageOK)
async def react_to_story(
    story_id:     str,
    data:         dict,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Ajouter ou modifier une réaction à une story."""
    emoji = data.get("emoji", "")
    if emoji not in REACTIONS:
        raise HTTPException(status_code=400, detail="Réaction invalide.")

    story = await db.stories.find_one({"_id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story introuvable.")

    existing = await db.story_reactions.find_one({
        "story_id": story_id,
        "user_id":  current_user["id"],
    })

    if existing:
        if existing["emoji"] == emoji:
            # Même emoji → supprimer
            await db.story_reactions.delete_one({"_id": existing["_id"]})
        else:
            # Nouvel emoji → mettre à jour
            await db.story_reactions.update_one(
                {"_id": existing["_id"]},
                {"$set": {"emoji": emoji}}
            )
    else:
        await db.story_reactions.insert_one({
            "_id":       str(uuid.uuid4()),
            "story_id":  story_id,
            "user_id":   current_user["id"],
            "emoji":     emoji,
            "created_at": datetime.utcnow(),
        })

        # Notifier l'auteur
        if story["author_id"] != current_user["id"]:
            from app.services.notification_service import create_notification
            sender_name = current_user.get("display_name", "")
            await create_notification(
                db           = db,
                recipient_id = story["author_id"],
                sender_id    = current_user["id"],
                notif_type   = "like",
                preview_text = f"{sender_name} a réagi {emoji} à votre story.",
            )

    return MessageOK(message="Réaction enregistrée.")


@router.post("/{story_id}/reply", response_model=MessageOK)
async def reply_to_story(
    story_id:     str,
    data:         dict,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Répondre à une story via message privé."""
    message = data.get("message", "").strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message vide.")

    story = await db.stories.find_one({"_id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story introuvable.")

    author_id = story["author_id"]
    if author_id == current_user["id"]:
        raise HTTPException(status_code=400, detail="Impossible de répondre à sa propre story.")

    # Trouver ou créer la conversation
    from bson import ObjectId
    conv = await db.conversations.find_one({
        "participants": {"$all": [current_user["id"], author_id]}
    })

    if not conv:
        conv = {
            "_id":           str(ObjectId()),
            "participants":  [current_user["id"], author_id],
            "last_message":  None,
            "unread_counts": {current_user["id"]: 0, author_id: 0},
            "updated_at":    datetime.utcnow(),
            "created_at":    datetime.utcnow(),
        }
        await db.conversations.insert_one(conv)

    # Créer le message avec référence à la story
    msg_doc = {
        "_id":             str(ObjectId()),
        "conversation_id": str(conv["_id"]),
        "sender_id":       current_user["id"],
        "msg_type":        "story_reply",
        "content":         message,
        "story_url":       story["media_url"],
        "story_type":      story["media_type"],
        "status":          "sent",
        "created_at":      datetime.utcnow(),
    }
    await db.messages.insert_one(msg_doc)

    # Mettre à jour la conversation
    await db.conversations.update_one(
        {"_id": str(conv["_id"])},
        {
            "$set": {
                "last_message": {
                    "text":      f"A répondu à votre story : {message[:30]}",
                    "sender_id": current_user["id"],
                },
                "updated_at": datetime.utcnow(),
            },
            "$inc": {f"unread_counts.{author_id}": 1}
        }
    )

    # Notifier via WS
    from app.websocket.manager import ws_manager
    sender_data = dict(current_user)
    sender_data.pop("hashed_password", None)
    await ws_manager.send_to_user(author_id, {
        "type":    "new_message",
        "message": {**msg_doc, "id": msg_doc["_id"], "sender": sender_data},
    })

    return MessageOK(message="Réponse envoyée.")


@router.delete("/{story_id}", response_model=MessageOK)
async def delete_story(
    story_id:     str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    story = await db.stories.find_one({"_id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story introuvable.")
    if story["author_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    try:
        from app.services.cloudinary_service import delete_media
        public_id = story["media_url"].split("/")[-1].split(".")[0]
        await delete_media(f"linkai/stories/{public_id}")
    except Exception:
        pass

    await db.stories.delete_one({"_id": story_id})
    await db.story_views.delete_many({"story_id": story_id})
    await db.story_reactions.delete_many({"story_id": story_id})
    return MessageOK(message="Story supprimée.")


@router.post("/{story_id}/views", response_model=MessageOK)
async def view_story(
    story_id:     str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    story = await db.stories.find_one({"_id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story introuvable.")

    # L'auteur ne compte pas comme vue
    if story["author_id"] == current_user["id"]:
        return MessageOK(message="Auteur — pas de vue comptée.")

    existing = await db.story_views.find_one({
        "story_id":  story_id,
        "viewer_id": current_user["id"],
    })

    if not existing:
        await db.story_views.insert_one({
            "_id":       str(uuid.uuid4()),
            "story_id":  story_id,
            "viewer_id": current_user["id"],
            "viewed_at": datetime.utcnow(),
        })
        await db.stories.update_one(
            {"_id": story_id},
            {"$inc": {"views_count": 1}}
        )

    return MessageOK(message="Story vue.")