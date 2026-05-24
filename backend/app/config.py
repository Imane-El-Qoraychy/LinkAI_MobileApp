from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Application
    APP_NAME: str = "LinkAI"
    DEBUG: bool = False

    # JWT
    JWT_SECRET_KEY: str = "changeme"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
      
    # MongoDB
    MONGODB_URL: str = ""
    DB_NAME:     str = "linkai_db"

    # Cloudinary (optionnel pour l'instant)
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # Agora (optionnel pour l'instant)
    AGORA_APP_ID: str = ""
    AGORA_APP_CERTIFICATE: str = ""
    AGORA_TOKEN_EXPIRY_SECONDS: int = 3600

    # Firebase (optionnel pour l'instant)
    FIREBASE_CREDENTIALS_PATH: str = ""
    FIREBASE_PROJECT_ID: str = ""
    
    #IA
    GROQ_API_KEY: str = ""

    class Config:
        env_file = ".env"

settings = Settings()

