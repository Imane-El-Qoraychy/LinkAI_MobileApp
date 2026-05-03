# routers/feed.py
# Gère les deux feeds : abonnements et global

from fastapi import APIRouter, Depends, Query
from app.database import get_db
from app.middleware.auth import get_current_user

router = APIRouter()


async def build_feed(posts_cursor, current_user_id: str, db) -> list:
    """
    Enrichit une liste de posts avec auteur + état du like.
    Réutilisé par les deux feeds.
    """
    posts = []
    async for post in posts_cursor:

        # Récupérer l'auteur
        author = await db.users.find_one({"_id": post["author_id"]})
        if author:
            author["id"] = str(author["_id"])

        # Vérifier si liké par l'utilisateur courant
        liked = await db.likes.find_one({
            "post_id": str(post["_id"]),
            "user_id": current_user_id
        })

        post["id"]       = str(post["_id"])
        post["author"]   = author
        post["is_liked"] = bool(liked)
        posts.append(post)

    return posts


@router.get("/following")
async def get_following_feed(
    page:         int = Query(1, ge=1),
    limit:        int = Query(20, ge=1, le=50),
    current_user      = Depends(get_current_user),
    db                = Depends(get_db),
):
    """
    Feed des abonnements.
    Retourne les posts des personnes suivies.
    
    Paramètres de pagination :
        page  → numéro de page (commence à 1)
        limit → nombre de posts par page (max 50)
    """

    # Étape 1 — Trouver les IDs des personnes suivies
    following_ids = []
    async for follow in db.follows.find({
        "follower_id": current_user["id"],
        "status":      "accepted"
    }):
        following_ids.append(follow["following_id"])

    # Personne suivi → feed vide
    if not following_ids:
        return {
            "posts":    [],
            "page":     page,
            "total":    0,
            "has_more": False,
            "message":  "Suivez des personnes pour voir leur contenu ici."
        }

    # Étape 2 — Récupérer les posts de ces personnes
    # Pagination : skip = (page - 1) * limit
    # Exemple page 1 → skip 0, page 2 → skip 20
    skip = (page - 1) * limit

    cursor = db.posts.find(
        {"author_id": {"$in": following_ids}}
    ).sort("created_at", -1).skip(skip).limit(limit)

    posts = await build_feed(cursor, current_user["id"], db)

    return {
        "posts":    posts,
        "page":     page,
        "total":    len(posts),
        "has_more": len(posts) == limit
    }


@router.get("/global")
async def get_global_feed(
    page:         int = Query(1, ge=1),
    limit:        int = Query(20, ge=1, le=50),
    current_user      = Depends(get_current_user),
    db                = Depends(get_db),
):
    """
    Feed global.
    Retourne tous les posts publics triés par date.
    Exclut les posts des comptes privés non suivis.
    """

    # Trouver les comptes privés que je ne suis pas
    my_following = set()
    async for follow in db.follows.find({
        "follower_id": current_user["id"],
        "status":      "accepted"
    }):
        my_following.add(follow["following_id"])

    # Trouver les IDs des comptes privés
    private_ids = []
    async for user in db.users.find({"is_private": True}):
        uid = str(user["_id"])
        # Exclure seulement si je ne les suis pas
        if uid not in my_following:
            private_ids.append(uid)

    # Récupérer tous les posts sauf ceux des comptes privés non suivis
    skip = (page - 1) * limit

    cursor = db.posts.find(
        {"author_id": {"$nin": private_ids}}
    ).sort("created_at", -1).skip(skip).limit(limit)

    posts = await build_feed(cursor, current_user["id"], db)

    return {
        "posts":    posts,
        "page":     page,
        "total":    len(posts),
        "has_more": len(posts) == limit
    }