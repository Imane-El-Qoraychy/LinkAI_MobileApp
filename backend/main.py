from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.database import connect_db, disconnect_db

from app.routers import auth
from app.routers import users
from app.routers import posts
from app.routers import feed
from app.routers import messages
from app.routers import calls
from app.routers import notifications
from app.routers import stories
from app.middleware.auth import get_current_user

from app.websocket.manager import router as ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    
    # Initialiser Firebase au démarrage
    from app.services.notification_service import _init_firebase
    _init_firebase()
    
    yield
    await disconnect_db()


app = FastAPI(
    title="LinkAI API",
    description="Backend du réseau social LinkAI",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    auth.router,
    prefix="/api/auth",
    tags=["Auth"]
)

app.include_router(
    users.router,
    prefix="/api/users",
    tags=["Users"]
)

app.include_router(
    posts.router,
    prefix="/api/posts",
    tags=["Posts"]
)

app.include_router(
    feed.router,
    prefix="/api/feed",
    tags=["Feed"]
)

app.include_router(
    messages.router,
    prefix="/api/messages",
    tags=["Messages"]
)

app.include_router(
    calls.router,
    prefix="/api/calls",
    tags=["Calls"]
)

app.include_router(
    notifications.router,
    prefix="/api/notifications",
    tags=["Notifications"]
)

app.include_router(
    stories.router,
    prefix="/api/stories",
    tags=["stories"],
)

app.include_router(ws_router)

@app.get("/")
async def root():
    return {"message": "LinkAI API fonctionne 🚀", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/api/test-auth", tags=["Test"])
async def test_auth(current_user=Depends(get_current_user)):
    """Route protégée — nécessite un token valide."""
    return {
        "message": "Tu es bien connecté !",
        "user_id": current_user["id"],
        "username": current_user["username"]
    }