# routers/users.py
# Gère les profils, la recherche et les abonnements

from datetime import datetime
from typing import List
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi import UploadFile, File

from pydantic import BaseModel

from app.services.cloudinary_service import upload_image

from bson import ObjectId

from app.database import get_db
from app.middleware.auth import get_current_user
from app.schemas.schemas import (
    UserPublic, UserPrivate,
    UpdateProfileRequest, MessageOK
)

router = APIRouter()


# ── Helper ───────────────────────────────────────────────────
def serialize_user(user: dict) -> dict:
    """
    Prépare un document MongoDB pour être retourné en JSON.
    Ajoute le champ "id" depuis "_id".
    """
    user["id"] = str(user["_id"])
    return user


# ════════════════════════════════════════════════════════════
# MON PROFIL
# ════════════════════════════════════════════════════════════

@router.get("/me", response_model=UserPrivate)
async def get_my_profile(
    current_user = Depends(get_current_user),
):
    """
    Retourne le profil complet de l'utilisateur connecté.
    Inclut l'email (vue privée).
    """
    return serialize_user(current_user)


@router.put("/me", response_model=UserPrivate)
async def update_my_profile(
    data: UpdateProfileRequest,
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """
    Modifie le profil de l'utilisateur connecté.
    Seuls les champs fournis sont modifiés (PATCH partiel).
    """
    # Construire le dict des champs à modifier
    # On ignore les champs None (non fournis)
    updates = {}
    if data.display_name is not None:
        updates["display_name"] = data.display_name
    if data.bio is not None:
        updates["bio"] = data.bio
    if data.is_private is not None:
        updates["is_private"] = data.is_private

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="Aucun champ à modifier."
        )

    updates["updated_at"] = datetime.utcnow()

    # Modifier en base
    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$set": updates}
    )

    # Récupérer le profil mis à jour
    updated = await db.users.find_one({"_id": current_user["id"]})
    return serialize_user(updated)


# ════════════════════════════════════════════════════════════
# RECHERCHE
# ════════════════════════════════════════════════════════════

@router.get("/search", response_model=List[UserPublic])
async def search_users(
    q:            str  = Query(..., min_length=1, description="Terme de recherche"),
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Recherche des utilisateurs par username ou display_name.
    Retourne jusqu'à 20 résultats.
    
    Query(...) → paramètre obligatoire dans l'URL
    Exemple : GET /api/users/search?q=imane
    """
    results = []
    q_lower = q.lower()

    # Parcourir tous les utilisateurs
    # (En production avec MongoDB, on utiliserait un index texte)
    async for user in db.users.find({}):
        # Exclure l'utilisateur connecté des résultats
        if str(user["_id"]) == current_user["id"]:
            continue

        # Chercher dans username et display_name
        if (q_lower in user.get("username", "").lower() or
            q_lower in user.get("display_name", "").lower()):
            results.append(serialize_user(user))

        # Limiter à 20 résultats
        if len(results) >= 20:
            break

    return results

@router.get("/{user_id}/posts")
async def get_user_posts(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Retourne tous les posts d'un utilisateur spécifique."""
    posts = []
    async for post in db.posts.find(
        {"author_id": user_id}
    ).sort("created_at", -1):

        author = await db.users.find_one({"_id": post["author_id"]})
        if author:
            author["id"] = str(author["_id"])

        liked = await db.likes.find_one({
            "post_id": str(post["_id"]),
            "user_id": current_user["id"]
        })

        post["id"]       = str(post["_id"])
        post["author"]   = author
        post["is_liked"] = bool(liked)
        posts.append(post)

    return posts
# ════════════════════════════════════════════════════════════
# PROFIL PUBLIC
# ════════════════════════════════════════════════════════════

@router.get("/{user_id}", response_model=UserPublic)
async def get_user_profile(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Retourne le profil public d'un utilisateur.
    {user_id} est un paramètre dynamique dans l'URL.
    """
    user = await db.users.find_one({"_id": user_id})

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable."
        )

    return serialize_user(user)


# ════════════════════════════════════════════════════════════
# FOLLOW / UNFOLLOW
# ════════════════════════════════════════════════════════════

@router.post("/{user_id}/follow", response_model=MessageOK)
async def follow_user(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """
    Suivre un utilisateur.
    - Compte public  → abonnement immédiat
    - Compte privé   → demande en attente
    """
    # Pas d'auto-follow
    if user_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas vous suivre vous-même."
        )

    # L'utilisateur cible existe ?
    target = await db.users.find_one({"_id": user_id})
    if not target:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable."
        )

    # Déjà abonné ?
    existing = await db.follows.find_one({
        "follower_id":  current_user["id"],
        "following_id": user_id,
    })
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Vous suivez déjà cet utilisateur."
        )

    # Déterminer le statut selon la visibilité du compte
    follow_status = "pending" if target.get("is_private") else "accepted"

    # Créer la relation
    await db.follows.insert_one({
        "_id":          str(ObjectId()),
        "follower_id":  current_user["id"],
        "following_id": user_id,
        "status":       follow_status,
        "created_at":   datetime.utcnow(),
    })

    # Si accepté → mettre à jour les compteurs
    if follow_status == "accepted":
        await db.users.update_one(
            {"_id": user_id},
            {"$inc": {"followers_count": 1}}
        )
        await db.users.update_one(
            {"_id": current_user["id"]},
            {"$inc": {"following_count": 1}}
        )
     # ── Notification follow ─────────────────
        from app.services.notification_service import create_notification
        sender = current_user.get("display_name", current_user.get("username", ""))
        await create_notification(
            db           = db,
            recipient_id = user_id,
            sender_id    = current_user["id"],
            notif_type   = "follow",
            preview_text = f"{sender} a commencé à vous suivre.",
        )
        message = "Demande envoyée." if follow_status == "pending" else "Abonnement effectué."
        return MessageOK(message=message)


@router.delete("/{user_id}/follow", response_model=MessageOK)
async def unfollow_user(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Se désabonner d'un utilisateur."""
    follow = await db.follows.find_one_and_delete({
        "follower_id":  current_user["id"],
        "following_id": user_id,
    })

    if not follow:
        raise HTTPException(
            status_code=404,
            detail="Vous ne suivez pas cet utilisateur."
        )

    # Mettre à jour les compteurs seulement si c'était accepté
    if follow["status"] == "accepted":
        await db.users.update_one(
            {"_id": user_id},
            {"$inc": {"followers_count": -1}}
        )
        await db.users.update_one(
            {"_id": current_user["id"]},
            {"$inc": {"following_count": -1}}
        )

    return MessageOK(message="Désabonnement effectué.")


@router.get("/{user_id}/followers", response_model=List[UserPublic])
async def get_followers(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Liste des abonnés d'un utilisateur."""
    followers = []
    async for follow in db.follows.find({
        "following_id": user_id,
        "status":       "accepted"
    }):
        user = await db.users.find_one({"_id": follow["follower_id"]})
        if user:
            followers.append(serialize_user(user))
    return followers

@router.get("/{user_id}/following", response_model=List[UserPublic])
async def get_following(
    user_id:      str,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Liste des abonnements d'un utilisateur."""
    following = []
    async for follow in db.follows.find({
        "follower_id": user_id,
        "status":      "accepted"
    }):
        user = await db.users.find_one({"_id": follow["following_id"]})
        if user:
            following.append(serialize_user(user))
    return following

@router.post("/me/avatar")
async def update_avatar(
    file:         UploadFile = File(...),
    current_user             = Depends(get_current_user),
    db                       = Depends(get_db),
):
    """Met à jour la photo de profil."""
    if file.content_type not in ["image/jpeg", "image/png", "image/webp"]:
        raise HTTPException(status_code=400, detail="Format non supporté.")

    contents = await file.read()
    url = await upload_image(
        contents,
        folder    = "avatars",
        public_id = f"avatar_{current_user['id']}"
    )

    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$set": {"avatar_url": url, "updated_at": datetime.utcnow()}}
    )

    updated = await db.users.find_one({"_id": current_user["id"]})
    return serialize_user(updated)

class FCMTokenRequest(BaseModel):
    fcm_token: str


@router.put("/me/fcm-token", response_model=MessageOK)
async def update_fcm_token(
    data:         FCMTokenRequest,
    current_user       = Depends(get_current_user),
    db                 = Depends(get_db),
):
    """Sauvegarde le token FCM pour les notifications push."""
    await db.users.update_one(
        {"_id": current_user["id"]},
        {"$set": {"fcm_token": data.fcm_token}}
    )
    return MessageOK(message="Token FCM mis à jour.")

@router.delete("/me", response_model=MessageOK)
async def delete_account(
    current_user = Depends(get_current_user),
    db           = Depends(get_db),
):
    """
    Supprime complètement le compte utilisateur.
    Supprime : profil, posts, commentaires, likes, follows,
               conversations, messages, notifications, tokens.
    """
    user_id = current_user["id"]

    # 1. Supprimer avatar Cloudinary
    if current_user.get("avatar_url"):
        try:
            from app.services.cloudinary_service import delete_media
            public_id = current_user["avatar_url"].split("/")[-1].split(".")[0]
            await delete_media(f"linkai/avatars/{public_id}")
        except Exception:
            pass

    # 2. Supprimer médias des posts
    async for post in db.posts.find({"author_id": user_id}):
        if post.get("media_url"):
            try:
                from app.services.cloudinary_service import delete_media
                public_id = post["media_url"].split("/")[-1].split(".")[0]
                resource_type = "video" if post.get("media_type") == "video" else "image"
                await delete_media(f"linkai/posts/{public_id}", resource_type)
            except Exception:
                pass

    # 3. Collections à nettoyer
    await db.posts.delete_many({"author_id": user_id})
    await db.comments.delete_many({"author_id": user_id})
    await db.likes.delete_many({"user_id": user_id})
    await db.follows.delete_many({
        "$or": [{"follower_id": user_id}, {"following_id": user_id}]
    })
    await db.notifications.delete_many({
        "$or": [{"recipient_id": user_id}, {"sender_id": user_id}]
    })
    await db.tokens.delete_many({"user_id": user_id})

    # 4. Conversations + messages
    async for conv in db.conversations.find({"participants": user_id}):
        await db.messages.delete_many({"conversation_id": str(conv["_id"])})
    await db.conversations.delete_many({"participants": user_id})

    # 5. Mettre à jour les compteurs des autres utilisateurs
    async for follow in db.follows.find({"following_id": user_id, "status": "accepted"}):
        await db.users.update_one(
            {"_id": follow["follower_id"]},
            {"$inc": {"following_count": -1}}
        )
    async for follow in db.follows.find({"follower_id": user_id, "status": "accepted"}):
        await db.users.update_one(
            {"_id": follow["following_id"]},
            {"$inc": {"followers_count": -1}}
        )

    # 6. Supprimer l'utilisateur
    await db.users.delete_one({"_id": user_id})

    return MessageOK(message="Compte supprimé définitivement.")