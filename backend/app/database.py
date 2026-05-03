# ============================================================
# database.py — Connexion à la base de données
# Pour l'instant : base de données en mémoire (dictionnaires Python)
# Plus tard : remplacer par MongoDB Atlas
# ============================================================

# Un dictionnaire Python qui simule nos "tiroirs" (collections)
# Clé = nom de la collection, Valeur = dictionnaire de documents
_storage = {
    "users":         {},
    "posts":         {},
    "likes":         {},
    "comments":      {},
    "follows":       {},
    "conversations": {},
    "messages":      {},
    "calls":         {},
    "notifications": {},
    "tokens":        {},
}


class Collection:
    """
    Simule une collection MongoDB.
    Une collection = un tiroir dans l'armoire.
    Exemple : db.users = tiroir des utilisateurs
    """

    def __init__(self, name: str):
        self.name = name
        # Pointe vers le bon tiroir dans _storage
        self._data = _storage[name]

    # ── Écrire un document ──────────────────────────────────
    async def insert_one(self, document: dict):
        """
        Ajoute un document dans la collection.
        Exemple : await db.users.insert_one({"_id": "1", "username": "imane"})
        """
        key = str(document["_id"])
        self._data[key] = document
        return document

    # ── Lire un document ────────────────────────────────────
    async def find_one(self, query: dict):
        """
        Cherche UN document qui correspond à la requête.
        Exemple : await db.users.find_one({"email": "test@test.com"})
        Retourne le document ou None si pas trouvé.
        """
        for doc in self._data.values():
            if self._matches(doc, query):
                return dict(doc)   # retourne une copie
        return None

    # ── Modifier un document ────────────────────────────────
    async def update_one(self, query: dict, update: dict):
        """
        Modifie UN document qui correspond à la requête.
        $set  → remplace des champs
        $inc  → incrémente un nombre (ex: likes_count + 1)
        """
        for key, doc in self._data.items():
            if self._matches(doc, query):
                if "$set" in update:
                    self._data[key].update(update["$set"])
                if "$inc" in update:
                    for field, value in update["$inc"].items():
                        current = self._data[key].get(field, 0)
                        self._data[key][field] = current + value
                return

    # ── Supprimer un document ───────────────────────────────
    async def delete_one(self, query: dict):
        """
        Supprime UN document qui correspond à la requête.
        """
        for key, doc in list(self._data.items()):
            if self._matches(doc, query):
                del self._data[key]
                return

    async def delete_many(self, query: dict):
        """Supprime TOUS les documents qui correspondent."""
        keys = [k for k, doc in self._data.items() if self._matches(doc, query)]
        for k in keys:
            del self._data[k]

    async def find_one_and_delete(self, query: dict):
        """Supprime et retourne le document supprimé."""
        for key, doc in list(self._data.items()):
            if self._matches(doc, query):
                del self._data[key]
                return dict(doc)
        return None

    async def update_many(self, query: dict, update: dict):
        """Modifie TOUS les documents qui correspondent."""
        for key, doc in self._data.items():
            if self._matches(doc, query):
                if "$set" in update:
                    self._data[key].update(update["$set"])

    # ── Lire plusieurs documents ────────────────────────────
    def find(self, query: dict = None):
        """
        Retourne un curseur pour lire plusieurs documents.
        On peut chaîner .sort() .skip() .limit()
        """
        return Cursor(self._data, query or {})

    async def create_index(self, *args, **kwargs):
        """En mémoire, les index ne servent à rien — on ignore."""
        pass

    # ── Vérification de correspondance ──────────────────────
    def _matches(self, doc: dict, query: dict) -> bool:
        """
        Vérifie si un document correspond à une requête.
        C'est le moteur de recherche simplifié.
        """
        for key, value in query.items():

            # Opérateur $or → au moins une condition doit être vraie
            if key == "$or":
                if not any(self._matches(doc, q) for q in value):
                    return False

            # Opérateur $text → recherche textuelle (ignorée ici)
            elif key == "$text":
                pass

            # Opérateurs de comparaison : $in, $nin, $ne, $all
            elif isinstance(value, dict):
                doc_value = doc.get(key)
                if "$in" in value:
                    if doc_value not in value["$in"]:
                        return False
                elif "$nin" in value:
                    if doc_value in value["$nin"]:
                        return False
                elif "$ne" in value:
                    if doc_value == value["$ne"]:
                        return False
                elif "$all" in value:
                    if not all(v in (doc_value or []) for v in value["$all"]):
                        return False

            # Comparaison directe : champ = valeur
            else:
                if doc.get(key) != value:
                    return False

        return True


class Cursor:
    """
    Simule un curseur MongoDB.
    Permet de chaîner les opérations : find().sort().skip().limit()
    """

    def __init__(self, data: dict, query: dict):
        # Filtre les documents dès la création
        col = Collection.__new__(Collection)
        col._data = data
        self._docs = [dict(doc) for doc in data.values() if col._matches(doc, query)]
        self._sort_field = None
        self._sort_asc   = True
        self._skip_n     = 0
        self._limit_n    = None

    def sort(self, field, direction=1):
        """Trie les résultats. 1 = croissant, -1 = décroissant."""
        self._sort_field = field
        self._sort_asc   = (direction == 1)
        return self   # retourne self pour pouvoir chaîner

    def skip(self, n: int):
        """Saute les n premiers résultats (pour la pagination)."""
        self._skip_n = n
        return self

    def limit(self, n: int):
        """Limite le nombre de résultats."""
        self._limit_n = n
        return self

    def __aiter__(self):
        """Rend le curseur itérable avec 'async for'."""
        docs = list(self._docs)

        # Appliquer le tri
        if self._sort_field:
            docs.sort(
                key=lambda d: d.get(self._sort_field) or "",
                reverse=not self._sort_asc
            )

        # Appliquer skip et limit
        docs = docs[self._skip_n:]
        if self._limit_n:
            docs = docs[:self._limit_n]

        self._iterator = iter(docs)
        return self

    async def __anext__(self):
        """Retourne le prochain document."""
        try:
            return next(self._iterator)
        except StopIteration:
            raise StopAsyncIteration


class Database:
    """
    Simule la base de données complète.
    db.users    → Collection users
    db.posts    → Collection posts
    etc.
    """
    def __getattr__(self, name: str) -> Collection:
        # Si la collection n'existe pas encore, la créer
        if name not in _storage:
            _storage[name] = {}
        return Collection(name)


# ── Instance globale ─────────────────────────────────────────
# Cette variable est utilisée dans tout le projet
_database = Database()


async def connect_db():
    """Appelée au démarrage de l'application."""
    print("✅ Base de données en mémoire prête")
    print("⚠️  Les données seront perdues à l'arrêt — mode développement")


async def disconnect_db():
    """Appelée à l'arrêt de l'application."""
    print("🔌 Base de données fermée")


def get_db() -> Database:
    """
    Fonction utilisée par FastAPI pour injecter la DB dans les routes.
    Exemple d'utilisation dans un router :
        async def ma_route(db = Depends(get_db)):
            user = await db.users.find_one({"email": "..."})
    """
    return _database