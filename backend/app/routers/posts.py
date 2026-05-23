# routers/posts.py
# Gère les publications : création, lecture, like, commentaires

from datetime import datetime
from typing import List
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from bson import ObjectId

from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import (
    PostResponse, CommentCreate,
    CommentResponse, MessageOK
)

from app.services.cloudinary_service import upload_image, upload_video

router = APIRouter()

@router.post("/upload", status_code=201)
async def create_post_with_file(
    file:       UploadFile = File(...),
    media_type: str        = Form(...),
    caption:    str        = Form(""),
    hashtags:   str        = Form("[]"),
    current_user            = Depends(get_current_user),
    db                      = Depends(get_db),
):
    """
    Crée un post avec upload de fichier réel vers Cloudinary.
    Utilisé par le frontend mobile (multipart/form-data).
    """
    import json

    # Lire le fichier
    contents = await file.read()

    # Vérifier la taille
    max_size = 10 * 1024 * 1024  # 10 Mo pour images
    if media_type == "video":
        max_size = 50 * 1024 * 1024  # 50 Mo pour vidéos

    if len(contents) > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"Fichier trop grand. Maximum : {max_size // 1024 // 1024} Mo"
        )

    # Upload selon le type
    media_url     = ""
    thumbnail_url = ""

    if media_type == "image":
        media_url = await upload_image(contents, folder="posts")
    elif media_type == "video":
        media_url, thumbnail_url = await upload_video(contents, folder="posts")
    else:
        raise HTTPException(status_code=400, detail="Type non supporté.")

    # Parser les hashtags
    try:
        tags = json.loads(hashtags)
    except Exception:
        tags = []

    # Créer le post
    post_doc = {
        "_id":            str(ObjectId()),
        "author_id":      current_user["id"],
        "media_type":     media_type,
        "media_url":      media_url,
        "thumbnail_url":  thumbnail_url,
        "caption":        caption[:2200],
        "hashtags":       tags,
        "likes_count":    0,
        "comments_count": 0,
        "created_at":     datetime.utcnow(),
    }
    await db.posts.insert_one(post_doc)
    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$inc": {"posts_count": 1}}
    )

    return await build_post_response(post_doc, current_user["id"], db)



# ── Helper ───────────────────────────────────────────────────
async def build_post_response(post: dict, current_user_id: str, db) -> dict:
    """
    Enrichit un post avec :
    - les infos de l'auteur (depuis la collection users)
    - si l'utilisateur courant a liké ce post
    """
    # Récupérer l'auteur
    author = await db.users.find_one({"_id": post["author_id"]})
    if author:
        author["id"] = str(author["_id"])

    # Vérifier si l'utilisateur courant a liké
    liked = await db.likes.find_one({
        "post_id": str(post["_id"]),
        "user_id": current_user_id
    })

    post["id"]       = str(post["_id"])
    post["author"]   = author
    post["is_liked"] = bool(liked)
    return post


# ════════════════════════════════════════════════════════════
# CRÉER UN POST
# ════════════════════════════════════════════════════════════

class PostCreate:
    """Données pour créer un post (sans fichier pour l'instant)."""
    def __init__(
        self,
        media_type: str,
        media_url:  str,
        caption:    str = "",
    ):
        self.media_type = media_type
        self.media_url  = media_url
        self.caption    = caption


from pydantic import BaseModel
class PostCreateSchema(BaseModel):
    media_type: str   = "image"
    media_url:  str               # URL directe pour l'instant
    caption:    str   = ""
    hashtags:   List[str] = []


@router.post("/", response_model=PostResponse, status_code=201)
async def create_post(
    data:         PostCreateSchema,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Crée une nouvelle publication.
    Pour l'instant on accepte une URL directe.
    Plus tard : upload Cloudinary.
    """
    if data.media_type not in ["image", "video"]:
        raise HTTPException(
            status_code=400,
            detail="media_type doit être 'image' ou 'video'."
        )

    post_doc = {
        "_id":            str(ObjectId()),
        "author_id":      current_user["id"],
        "media_type":     data.media_type,
        "media_url":      data.media_url,
        "thumbnail_url":  "",
        "caption":        data.caption[:2200],
        "hashtags":       data.hashtags,
        "likes_count":    0,
        "comments_count": 0,
        "created_at":     datetime.utcnow(),
    }

    await db.posts.insert_one(post_doc)

    # Incrémenter le compteur de posts de l'auteur
    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$inc": {"posts_count": 1}}
    )

    return await build_post_response(post_doc, current_user["id"], db)


# ════════════════════════════════════════════════════════════
# LIRE UN POST
# ════════════════════════════════════════════════════════════

@router.get("/{post_id}", response_model=PostResponse)
async def get_post(
    post_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Retourne un post par son ID."""
    post = await db.posts.find_one({"_id": post_id})

    if not post:
        raise HTTPException(
            status_code=404,
            detail="Publication introuvable."
        )

    return await build_post_response(post, current_user["id"], db)


# ════════════════════════════════════════════════════════════
# SUPPRIMER UN POST
# ════════════════════════════════════════════════════════════

@router.delete("/{post_id}", response_model=MessageOK)
async def delete_post(
    post_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Supprime une publication.
    Seulement l'auteur peut supprimer son post.
    """
    post = await db.posts.find_one({"_id": post_id})

    if not post:
        raise HTTPException(
            status_code=404,
            detail="Publication introuvable."
        )

    # Vérifier que c'est bien l'auteur
    if post["author_id"] != current_user["id"]:
        raise HTTPException(
            status_code=403,
            detail="Vous n'êtes pas l'auteur de ce post."
        )

    # Supprimer le post
    await db.posts.delete_one({"_id": post_id})

    # Supprimer les likes et commentaires associés
    await db.likes.delete_many({"post_id": post_id})
    await db.comments.delete_many({"post_id": post_id})

    # Décrémenter le compteur de posts
    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$inc": {"posts_count": -1}}
    )

    return MessageOK(message="Publication supprimée.")


# ════════════════════════════════════════════════════════════
# LIKE / UNLIKE
# ════════════════════════════════════════════════════════════

@router.post("/{post_id}/like", response_model=MessageOK)
async def toggle_like(
    post_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Toggle du like :
    - Si pas encore liké → like
    - Si déjà liké       → unlike
    C'est le même endpoint pour les deux actions.
    """
    post = await db.posts.find_one({"_id": post_id})
    if not post:
        raise HTTPException(
            status_code=404,
            detail="Publication introuvable."
        )

    existing_like = await db.likes.find_one({
        "post_id": post_id,
        "user_id": current_user["id"]
    })

    if existing_like:
        # Unlike — supprimer le like
        await db.likes.delete_one({
            "post_id": post_id,
            "user_id": current_user["id"]
        })
        await db.posts.update_one(
            {"_id": post_id},
            {"$inc": {"likes_count": -1}}
        )
        return MessageOK(message="Like retiré.")
    else:
        # Like — ajouter le like
        await db.likes.insert_one({
            "_id":        str(ObjectId()),
            "post_id":    post_id,
            "user_id":    current_user["id"],
            "created_at": datetime.utcnow(),
        })
        await db.posts.update_one(
            {"_id": post_id},
            {"$inc": {"likes_count": 1}}
        )

         # ── Notification ─────────────────────
        if not existing_like and post["author_id"] != current_user["id"]:
            from app.services.notification_service import create_notification
            sender = current_user.get("display_name", current_user.get("username", ""))
            await create_notification(
                db           = db,
                recipient_id = post["author_id"],
                sender_id    = current_user["id"],
                notif_type   = "like",
                preview_text = f"{sender} a aimé votre publication.",
                post_id      = post_id,
      )

        return MessageOK(message="Publication likée.")

@router.get("/{post_id}/likes")
async def get_post_likes(
    post_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Retourne la liste des utilisateurs qui ont liké un post."""
    users = []
    async for like in db.likes.find({"post_id": post_id}):
        user = await db.users.find_one({"_id": like["user_id"]})
        if user:
            user["id"] = str(user["_id"])
            user.pop("hashed_password", None)
            users.append(user)
    return users

# ════════════════════════════════════════════════════════════
# COMMENTAIRES
# ════════════════════════════════════════════════════════════

@router.get("/{post_id}/comments", response_model=List[CommentResponse])
async def get_comments(
    post_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Retourne tous les commentaires d'un post."""
    comments = []
    async for comment in db.comments.find({"post_id": post_id}):
        author = await db.users.find_one({"_id": comment["author_id"]})
        if author:
            author["id"] = str(author["_id"])
        comment["id"]     = str(comment["_id"])
        comment["author"] = author
        comments.append(comment)
    return comments


@router.post("/{post_id}/comments", response_model=CommentResponse, status_code=201)
async def add_comment(
    post_id:      str,
    data:         CommentCreate,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Ajoute un commentaire à une publication."""
    post = await db.posts.find_one({"_id": post_id})
    if not post:
        raise HTTPException(
            status_code=404,
            detail="Publication introuvable."
        )

    comment_doc = {
        "_id":        str(ObjectId()),
        "post_id":    post_id,
        "author_id":  current_user["id"],
        "content":    data.content,
        "created_at": datetime.utcnow(),
    }
    await db.comments.insert_one(comment_doc)

    # Incrémenter le compteur de commentaires
    await db.posts.update_one(
        {"_id": post_id},
        {"$inc": {"comments_count": 1}}
    )
    # ── Notification commentaire ─────────────────
    if post["author_id"] != current_user["id"]:
        from app.services.notification_service import create_notification
        sender = current_user.get("display_name", current_user.get("username", ""))
        await create_notification(
            db           = db,
            recipient_id = post["author_id"],
            sender_id    = current_user["id"],
            notif_type   = "comment",
            preview_text = f"{sender} a commenté : {data.content[:40]}",
            post_id      = post_id,
        )
    comment_doc["id"]     = comment_doc["_id"]
    comment_doc["author"] = {**current_user}
    return comment_doc

@router.delete("/{post_id}/comments/{comment_id}", response_model=MessageOK)
async def delete_comment(
    post_id:      str,
    comment_id:   str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Supprime un commentaire (auteur du commentaire ou auteur du post)."""
    comment = await db.comments.find_one({"_id": comment_id})
    if not comment:
        raise HTTPException(status_code=404, detail="Commentaire introuvable.")

    post = await db.posts.find_one({"_id": post_id})

    # Autorisation : auteur du commentaire OU auteur du post
    is_comment_author = comment["author_id"] == current_user["id"]
    is_post_author    = post and post["author_id"] == current_user["id"]

    if not is_comment_author and not is_post_author:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    await db.comments.delete_one({"_id": comment_id})
    await db.posts.update_one(
        {"_id": post_id},
        {"$inc": {"comments_count": -1}}
    )
    return MessageOK(message="Commentaire supprimé.")