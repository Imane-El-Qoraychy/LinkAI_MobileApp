# routers/auth.py
# Gère l'inscription, la connexion et le renouvellement des tokens

from datetime import datetime, timedelta
from fastapi import APIRouter, HTTPException, status, Depends
from bson import ObjectId

from app.database import get_db
from app.schemas.schemas import (
    RegisterRequest, LoginRequest,
    TokenResponse, RefreshRequest, MessageOK
)
from app.middleware.auth import (
    hash_password, verify_password,
    create_access_token, create_refresh_token,
    decode_token
)
from app.config import settings

# APIRouter crée un groupe de routes
# On le branche sur /api/auth dans main.py
router = APIRouter()


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(data: RegisterRequest, db=Depends(get_db)):
    """
    Inscription d'un nouvel utilisateur.
    
    Étapes :
    1. Vérifier que l'email n'existe pas déjà
    2. Vérifier que le username n'existe pas déjà
    3. Hasher le mot de passe
    4. Sauvegarder l'utilisateur
    5. Créer et retourner les tokens
    """

    # Étape 1 — Email unique
    existing_email = await db.users.find_one({"email": data.email.lower()})
    if existing_email:
        raise HTTPException(
            status_code=400,
            detail="Cet email est déjà utilisé."
        )

    # Étape 2 — Username unique
    existing_username = await db.users.find_one({"username": data.username.lower()})
    if existing_username:
        raise HTTPException(
            status_code=400,
            detail="Ce pseudonyme est déjà utilisé."
        )

    # Étape 3 — Créer le document utilisateur
    # str(ObjectId()) génère un ID unique comme "507f1f77bcf86cd799439011"
    user_id = str(ObjectId())

    user_doc = {
        "_id":             user_id,
        "username":        data.username.lower(),
        "email":           data.email.lower(),
        "hashed_password": hash_password(data.password),
        "display_name":    data.display_name,
        "bio":             "",
        "avatar_url":      "",
        "is_private":      False,
        "is_online":       True,
        "followers_count": 0,
        "following_count": 0,
        "posts_count":     0,
        "created_at":      datetime.utcnow(),
    }

    # Étape 4 — Sauvegarder en base
    await db.users.insert_one(user_doc)

    # Étape 5 — Créer les tokens
    access_token  = create_access_token(user_id)
    refresh_token = create_refresh_token(user_id)

    # Sauvegarder le refresh token en base (pour pouvoir le révoquer)
    await db.tokens.insert_one({
        "_id":        str(ObjectId()),
        "user_id":    user_id,
        "token":      refresh_token,
        "expires_at": datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        "created_at": datetime.utcnow(),
    })

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token
    )


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db=Depends(get_db)):
    """
    Connexion d'un utilisateur existant.

    Étapes :
    1. Trouver l'utilisateur par email
    2. Vérifier le mot de passe
    3. Créer et retourner les tokens
    """

    # Étape 1 — Trouver l'utilisateur
    user = await db.users.find_one({"email": data.email.lower()})

    # Étape 2 — Vérifier le mot de passe
    # IMPORTANT : même message d'erreur si email ou mdp incorrect
    # → ne pas dire "email introuvable" (donnerait trop d'infos)
    if not user or not verify_password(data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect."
        )

    user_id = str(user["_id"])

    # Mettre l'utilisateur en ligne
    await db.users.update_one(
        {"_id": user_id},
        {"$set": {"is_online": True}}
    )

    # Étape 3 — Créer les tokens
    access_token  = create_access_token(user_id)
    refresh_token = create_refresh_token(user_id)

    await db.tokens.insert_one({
        "_id":        str(ObjectId()),
        "user_id":    user_id,
        "token":      refresh_token,
        "expires_at": datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        "created_at": datetime.utcnow(),
    })

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh(data: RefreshRequest, db=Depends(get_db)):
    """
    Renouvelle l'access token avec le refresh token.
    
    Principe de rotation :
    - L'ancien refresh token est supprimé
    - Un nouveau refresh token est créé
    → Si quelqu'un vole le refresh token et l'utilise,
      l'utilisateur légitime sera déconnecté au prochain refresh
    """

    # Vérifier que le refresh token existe en base
    stored = await db.tokens.find_one({"token": data.refresh_token})
    if not stored:
        raise HTTPException(
            status_code=401,
            detail="Token invalide ou révoqué."
        )

    # Décoder et vérifier le token
    payload = decode_token(data.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=401,
            detail="Type de token invalide."
        )

    user_id = payload["sub"]

    # Rotation : supprimer l'ancien, créer le nouveau
    await db.tokens.delete_one({"token": data.refresh_token})

    new_access  = create_access_token(user_id)
    new_refresh = create_refresh_token(user_id)

    await db.tokens.insert_one({
        "_id":        str(ObjectId()),
        "user_id":    user_id,
        "token":      new_refresh,
        "expires_at": datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        "created_at": datetime.utcnow(),
    })

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_refresh
    )


@router.post("/logout", response_model=MessageOK)
async def logout(data: RefreshRequest, db=Depends(get_db)):
    """
    Déconnexion : révoque le refresh token.
    L'access token expire naturellement après 1h.
    """
    stored = await db.tokens.find_one({"token": data.refresh_token})

    if stored:
        # Mettre l'utilisateur hors ligne
        await db.users.update_one(
            {"_id": stored["user_id"]},
            {"$set": {"is_online": False}}
        )
        # Supprimer le refresh token
        await db.tokens.delete_one({"token": data.refresh_token})

    return MessageOK(message="Déconnexion réussie.")