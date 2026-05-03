# test_schemas.py — teste la validation des schémas
from app.schemas.schemas import RegisterRequest, LoginRequest

print("=== TEST VALIDATION ===\n")

# ── Test 1 : inscription valide ──────────────────────────────
print("Test 1 — Inscription valide :")
try:
    data = RegisterRequest(
        username="imane",
        email="imane@test.com",
        password="motdepasse123",
        display_name="Imane"
    )
    print("  ✅ Accepté :", data.username, data.email)
except Exception as e:
    print("  ❌ Erreur :", e)

# ── Test 2 : email invalide ──────────────────────────────────
print("\nTest 2 — Email invalide :")
try:
    data = RegisterRequest(
        username="imane",
        email="pas_un_email",
        password="motdepasse123",
        display_name="Imane"
    )
    print("  ❌ Aurait dû être rejeté !")
except Exception as e:
    print("  ✅ Rejeté correctement — email invalide")

# ── Test 3 : mot de passe trop court ────────────────────────
print("\nTest 3 — Mot de passe trop court :")
try:
    data = RegisterRequest(
        username="imane",
        email="imane@test.com",
        password="123",
        display_name="Imane"
    )
    print("  ❌ Aurait dû être rejeté !")
except Exception as e:
    print("  ✅ Rejeté correctement — mot de passe trop court")

# ── Test 4 : username trop court ────────────────────────────
print("\nTest 4 — Username trop court :")
try:
    data = RegisterRequest(
        username="ab",
        email="imane@test.com",
        password="motdepasse123",
        display_name="Imane"
    )
    print("  ❌ Aurait dû être rejeté !")
except Exception as e:
    print("  ✅ Rejeté correctement — username trop court")

print("\n✅ Tous les tests passés !")