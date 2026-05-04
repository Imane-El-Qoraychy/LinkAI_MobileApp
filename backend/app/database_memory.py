"""
LinkAI — Connexion MongoDB via Motor (driver async)
Remplace la base de données en mémoire par MongoDB Atlas.
"""
import motor.motor_asyncio
from app.config import settings

# Variables globales
client = None
db     = None


async def connect_db():
    """Établit la connexion à MongoDB Atlas."""
    global client, db

    if settings.MONGODB_URL:
        # MongoDB Atlas ou local
        client = motor.motor_asyncio.AsyncIOMotorClient(settings.MONGODB_URL)
        db     = client[settings.DB_NAME]
        await _create_indexes()
        print(f"✅ Connecté à MongoDB : {settings.DB_NAME}")
    else:
        # Fallback en mémoire si pas d'URL configurée
        print("⚠️  MONGODB_URL non configuré — base de données en mémoire utilisée")
        from app.database_memory import MemoryDB
        db = MemoryDB()


async def disconnect_db():
    """Ferme la connexion."""
    global client
    if client:
        client.close()
        print("🔌 Déconnecté de MongoDB")


async def _create_indexes():
    """Crée les index pour les performances."""
    try:
        await db.users.create_index("email",    unique=True)
        await db.users.create_index("username", unique=True)
        await db.users.create_index(
            [("username", "text"), ("display_name", "text")]
        )
        await db.posts.create_index("author_id")
        await db.posts.create_index("created_at")
        await db.messages.create_index("conversation_id")
        await db.tokens.create_index("user_id")
        print("✅ Index MongoDB créés")
    except Exception as e:
        print(f"⚠️  Index non créés : {e}")


def get_db():
    """Retourne l'instance de la base de données."""
    return db

class MemoryDB:
    """Wrapper pour utiliser FakeDB comme fallback."""
    def __getattr__(self, name: str):
        return FakeCollection(name)