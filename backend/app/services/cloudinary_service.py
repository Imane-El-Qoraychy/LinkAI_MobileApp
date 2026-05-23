"""
LinkAI — Service Cloudinary
Upload des images, vidéos et fichiers audio
"""
import cloudinary
import cloudinary.uploader
from app.config import settings

# Configuration automatique depuis .env
cloudinary.config(
    cloud_name = settings.CLOUDINARY_CLOUD_NAME,
    api_key    = settings.CLOUDINARY_API_KEY,
    api_secret = settings.CLOUDINARY_API_SECRET,
    secure     = True,
)


async def upload_image(
    file_bytes: bytes,
    folder:     str = "posts",
    public_id:  str = None,
) -> str:
    """
    Upload une image vers Cloudinary.
    Retourne l'URL publique HTTPS.
    """
    options = {
        "folder":        f"linkai/{folder}",
        "resource_type": "image",
        "quality":       "auto",
        "fetch_format":  "auto",
    }
    if public_id:
        options["public_id"] = public_id

    result = cloudinary.uploader.upload(file_bytes, **options)
    return result["secure_url"]


async def upload_video(
    file_bytes: bytes,
    folder:     str = "posts",
) -> tuple:
    """
    Upload une vidéo vers Cloudinary.
    Retourne (url_video, url_thumbnail).
    """
    result = cloudinary.uploader.upload(
        file_bytes,
        folder        = f"linkai/{folder}",
        resource_type = "video",
        chunk_size    = 6_000_000,
    )
    video_url     = result["secure_url"]
    # Générer la vignette automatiquement
    thumbnail_url = result.get("secure_url", "").replace(
        "/upload/", "/upload/w_400,h_400,c_fill/"
    ).replace(".mp4", ".jpg")

    return video_url, thumbnail_url


async def upload_audio(
    file_bytes: bytes,
    folder:     str = "voice_messages",
) -> str:
    """Upload un fichier audio vers Cloudinary."""
    result = cloudinary.uploader.upload(
        file_bytes,
        folder        = f"linkai/{folder}",
        resource_type = "video",  # Cloudinary traite l'audio comme vidéo
    )
    return result["secure_url"]

async def delete_media(public_id: str, resource_type: str = "image"):
    """Supprime un média de Cloudinary."""
    try:
        cloudinary.uploader.destroy(public_id, resource_type=resource_type)
        print(f"✅ Cloudinary supprimé : {public_id}")
    except Exception as e:
        print(f"⚠️  Cloudinary delete error : {e}")