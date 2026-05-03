# schemas/schemas.py
# Définit la forme des données que l'API accepte et retourne.
# Pydantic valide automatiquement chaque champ.

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Literal
from datetime import datetime


# ════════════════════════════════════════════════════════════
# AUTH — Ce que l'API reçoit et retourne pour l'authentification
# ════════════════════════════════════════════════════════════

class RegisterRequest(BaseModel):
    """
    Données reçues quand un utilisateur s'inscrit.
    Pydantic vérifie automatiquement :
        - username : entre 3 et 30 caractères
        - email    : format email valide
        - password : au moins 8 caractères
    """
    username:     str      = Field(..., min_length=3, max_length=30)
    email:        EmailStr                   # EmailStr vérifie le format email
    password:     str      = Field(..., min_length=8)
    display_name: str      = Field(..., min_length=1, max_length=50)


class LoginRequest(BaseModel):
    """Données reçues quand un utilisateur se connecte."""
    email:    EmailStr
    password: str


class TokenResponse(BaseModel):
    """Ce que l'API retourne après connexion ou inscription."""
    access_token:  str
    refresh_token: str
    token_type:    str = "bearer"


class RefreshRequest(BaseModel):
    """Données reçues pour renouveler le token."""
    refresh_token: str


# ════════════════════════════════════════════════════════════
# USERS — Profils utilisateurs
# ════════════════════════════════════════════════════════════

class UserPublic(BaseModel):
    """
    Vue publique d'un utilisateur.
    Ce que n'importe qui peut voir.
    IMPORTANT : pas de hashed_password, pas d'email ici.
    """
    id:              str
    username:        str
    display_name:    str
    bio:             str
    avatar_url:      str
    is_private:      bool
    is_online:       bool
    followers_count: int
    following_count: int
    posts_count:     int


class UserPrivate(UserPublic):
    """
    Vue privée — seulement pour l'utilisateur connecté lui-même.
    Hérite de UserPublic et ajoute l'email.
    """
    email: str


class UpdateProfileRequest(BaseModel):
    """Données pour modifier son profil."""
    display_name: Optional[str] = Field(None, max_length=50)
    bio:          Optional[str] = Field(None, max_length=150)
    is_private:   Optional[bool] = None


# ════════════════════════════════════════════════════════════
# POSTS — Publications
# ════════════════════════════════════════════════════════════

class PostResponse(BaseModel):
    """Ce que l'API retourne pour un post."""
    id:             str
    author:         UserPublic
    media_type:     str
    media_url:      str
    caption:        str
    hashtags:       List[str]
    likes_count:    int
    comments_count: int
    is_liked:       bool
    created_at:     datetime


class CommentCreate(BaseModel):
    """Données pour créer un commentaire."""
    content: str = Field(..., min_length=1, max_length=300)


class CommentResponse(BaseModel):
    """Ce que l'API retourne pour un commentaire."""
    id:         str
    author:     UserPublic
    content:    str
    created_at: datetime


# ════════════════════════════════════════════════════════════
# MESSAGES
# ════════════════════════════════════════════════════════════

class ConversationResponse(BaseModel):
    """Ce que l'API retourne pour une conversation."""
    id:           str
    other_user:   UserPublic
    last_message: Optional[dict]
    unread_count: int
    updated_at:   datetime


class MessageResponse(BaseModel):
    """Ce que l'API retourne pour un message."""
    id:              str
    conversation_id: str
    sender:          UserPublic
    msg_type:        str
    content:         Optional[str]
    media_url:       Optional[str]
    status:          str
    created_at:      datetime


# ════════════════════════════════════════════════════════════
# CALLS — Appels audio/vidéo
# ════════════════════════════════════════════════════════════

class CallInitiate(BaseModel):
    """Données pour initier un appel."""
    recipient_id: str
    call_type:    Literal["audio", "video"]


# ════════════════════════════════════════════════════════════
# COMMUN
# ════════════════════════════════════════════════════════════

class MessageOK(BaseModel):
    """Réponse simple de confirmation."""
    message: str