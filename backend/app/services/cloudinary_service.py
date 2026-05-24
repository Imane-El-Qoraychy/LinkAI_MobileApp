"""
LinkAI — Service Cloudinary
"""
import asyncio
from functools import partial
import cloudinary
import cloudinary.uploader
from app.config import settings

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
    loop = asyncio.get_event_loop()
    options = {
        "folder":        f"linkai/{folder}",
        "resource_type": "image",
        "quality":       "auto",
        "fetch_format":  "auto",
    }
    if public_id:
        options["public_id"] = public_id

    upload_func = partial(cloudinary.uploader.upload, file_bytes, **options)
    result = await loop.run_in_executor(None, upload_func)
    return result["secure_url"]


async def upload_video(
    file_bytes: bytes,
    folder:     str = "posts",
) -> tuple:
    loop = asyncio.get_event_loop()

    upload_func = partial(
        cloudinary.uploader.upload,
        file_bytes,
        folder        = f"linkai/{folder}",
        resource_type = "video",   # ← IMPORTANT : video pas image
        chunk_size    = 6_000_000,
    )

    result = await loop.run_in_executor(None, upload_func)

    video_url = result["secure_url"]  # ← URL .mp4 dans /video/upload/

    print(f"✅ VIDEO URL: {video_url}")
    print(f"✅ RESOURCE TYPE: {result.get('resource_type')}")

    # Thumbnail depuis l'URL vidéo
    thumbnail_url = video_url.replace(
        "/video/upload/",
        "/video/upload/w_400,h_400,c_fill,so_0/"
    ).replace(".mp4", ".jpg")

    print(f"✅ THUMBNAIL: {thumbnail_url}")

    return video_url, thumbnail_url


async def upload_audio(
    file_bytes: bytes,
    folder:     str = "voice_messages",
) -> str:
    loop = asyncio.get_event_loop()
    upload_func = partial(
        cloudinary.uploader.upload,
        file_bytes,
        folder        = f"linkai/{folder}",
        resource_type = "video",
    )
    result = await loop.run_in_executor(None, upload_func)
    return result["secure_url"]


async def delete_media(public_id: str, resource_type: str = "image"):
    try:
        cloudinary.uploader.destroy(public_id, resource_type=resource_type)
        print(f"✅ Cloudinary supprimé : {public_id}")
    except Exception as e:
        print(f"⚠️  Cloudinary delete error : {e}")