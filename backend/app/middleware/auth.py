# middleware/auth.py
# Gère tout ce qui touche à la sécurité :
#   - hachage des mots de passe (bcrypt)
#   - création et vérification des tokens JWT
#   - dépendance FastAPI pour protéger les routes

from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from passlib.context import CryptContext

from app.config import settings
from app.database import get_db


# ── Bcrypt ───────────────────────────────────────────────────
# CryptContext configure l'algorithme de hachage
# rounds=12 → plus c'est élevé, plus c'est lent à craquer
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """
    Transforme un mot de passe en hash bcrypt.
    Exemple :
        hash_password("motdepasse123")
        → "$2b$12$abc..."
    Ce hash est ce qu'on stocke en base. Jamais le mot de passe original.
    """
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    """
    Vérifie qu'un mot de passe correspond à son hash.
    Exemple :
        verify_password("motdepasse123", "$2b$12$abc...") → True
        verify_password("mauvais",       "$2b$12$abc...") → False
    """
    return pwd_context.verify(plain, hashed)


# ── JWT ──────────────────────────────────────────────────────
def create_access_token(user_id: str) -> str:
    """
    Crée un token d'accès JWT.
    Payload = les données encodées dans le token :
        - sub   : l'identifiant de l'utilisateur
        - type  : "access" (pour distinguer des refresh tokens)
        - exp   : date d'expiration
        - iat   : date de création (issued at)
    """
    expire = datetime.utcnow() + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    payload = {
        "sub":  user_id,
        "type": "access",
        "exp":  expire,
        "iat":  datetime.utcnow(),
    }
    # jwt.encode() signe le payload avec la clé secrète
    # → si quelqu'un modifie le payload, la signature ne correspondra plus
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    """
    Crée un token de renouvellement (longue durée).
    Même principe que l'access token mais expire dans 7 jours.
    """
    expire = datetime.utcnow() + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )
    payload = {
        "sub":  user_id,
        "type": "refresh",
        "exp":  expire,
        "iat":  datetime.utcnow(),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    """
    Décode et vérifie un token JWT.
    Lève une exception HTTP 401 si :
        - le token est invalide (modifié)
        - le token est expiré
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expiré. Reconnectez-vous.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide.",
        )


# ── Protection des routes ────────────────────────────────────
# HTTPBearer extrait automatiquement le token depuis le header :
# Authorization: Bearer <token>
bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db = Depends(get_db),
):
    """
    Dépendance FastAPI injectée dans les routes protégées.

    Comment l'utiliser dans un router :
        @router.get("/profil")
        async def mon_profil(current_user = Depends(get_current_user)):
            return current_user

    Ce que ça fait automatiquement :
        1. Extrait le token du header Authorization
        2. Vérifie que le token est valide
        3. Récupère l'utilisateur depuis la DB
        4. Injecte l'utilisateur dans la fonction
    """
    token   = credentials.credentials
    payload = decode_token(token)

    # Vérifier que c'est bien un access token (pas un refresh token)
    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Type de token invalide.",
        )

    user_id = payload.get("sub")
    user    = await db.users.find_one({"_id": user_id})

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur introuvable.",
        )

    # Ajouter un champ "id" en string pour la cohérence
    user["id"] = str(user["_id"])
    return user

def extract_user_id_from_ws_token(token: str):
    """
    Version simplifiée pour les WebSockets.
    Retourne l'user_id ou None si token invalide.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        if payload.get("type") == "access":
            return payload.get("sub")
    except Exception:
        return None
    return None