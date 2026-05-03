import asyncio
from app.database import get_db

async def test():
    db = get_db()
    
    # 1. Insérer un utilisateur
    await db.users.insert_one({
        "_id": "1",
        "username": "imane",
        "email": "imane@test.com"
    })
    print("✅ Utilisateur inséré")
    
    # 2. Le retrouver
    user = await db.users.find_one({"username": "imane"})
    print("✅ Utilisateur trouvé :", user)
    
    # 3. Modifier son email
    await db.users.update_one(
        {"_id": "1"},
        {"$set": {"email": "nouveau@test.com"}}
    )
    print("✅ Email modifié")
    
    # 4. Vérifier la modification
    user = await db.users.find_one({"_id": "1"})
    print("✅ Nouvel email :", user["email"])
    
    # 5. Supprimer
    await db.users.delete_one({"_id": "1"})
    print("✅ Utilisateur supprimé")
    
    # 6. Vérifier la suppression
    user = await db.users.find_one({"_id": "1"})
    print("✅ Après suppression :", user)

asyncio.run(test())