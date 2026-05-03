# test_auth.py — teste le hachage et les tokens
from app.middleware.auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_token
)

print("=== TEST BCRYPT ===")

# Hacher un mot de passe
hashed = hash_password("motdepasse123")
print("Hash généré    :", hashed[:30], "...")

# Vérifier le bon mot de passe
result1 = verify_password("motdepasse123", hashed)
print("Bon mot de passe :", result1)

# Vérifier un mauvais mot de passe
result2 = verify_password("mauvais", hashed)
print("Mauvais mot de passe :", result2)

print("\n=== TEST JWT ===")

# Créer un token
token = create_access_token("user_123")
print("Token créé     :", token[:40], "...")

# Décoder le token
payload = decode_token(token)
print("User ID décodé :", payload["sub"])
print("Type du token  :", payload["type"])
print("Expiration     :", payload["exp"])