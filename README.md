# LinkAI

##  Description

LinkAI est une application mobile de réseau social développée avec React Native, Expo et TypeScript.

L'application combine plusieurs fonctionnalités au sein d'une plateforme unique :

* Authentification sécurisée
* Publications et fil d'actualité
* Stories temporaires
* Reels et contenus multimédias
* Suivi des utilisateurs
* Messagerie instantanée
* Messages vocaux
* Notifications en temps réel
* Appels audio et vidéo
* Assistant IA conversationnel basé sur LLaMA 3

Le projet a été réalisé dans le cadre du module de Développement Web Mobile.

---

##  Technologies utilisées

### Frontend Mobile

* React Native
* Expo
* TypeScript
* Expo Router
* Zustand
* Axios

### Backend

* FastAPI
* Python
* WebSocket
* JWT Authentication

### Base de données

* MongoDB Atlas

### Services externes

* Cloudinary (stockage des médias)
* Agora RTC (appels audio et vidéo)
* Groq API + LLaMA 3 (assistant IA)
* Firebase (notifications push)

---

##  Architecture

L'application suit une architecture Client-Serveur.

Mobile App (React Native)
↓
REST API (HTTPS)
↓
FastAPI Backend
↓
MongoDB Atlas

Services intégrés :

* Cloudinary
* Agora RTC
* Firebase
* Groq API

Communication temps réel :

* WebSocket
* Notifications
* Messagerie instantanée
* Signaling des appels

---

##  Structure du projet

### Mobile

```text
mobile/
├── app/
│   ├── auth/
│   ├── call/
│   ├── chat/
│   ├── followers/
│   ├── post/
│   ├── profile/
│   ├── settings/
│   ├── stories/
│   └── tabs/
├── assets/
├── components/
├── hooks/
├── services/
├── store/
├── App.tsx
├── app.json
├── package.json
└── tsconfig.json
```

### Backend

```text
backend/
├── app/
│   ├── middleware/
│   ├── models/
│   ├── routers/
│   ├── schemas/
│   ├── services/
│   ├── utils/
│   └── websocket/
├── main.py
├── config.py
├── database.py
├── database_memory.py
├── requirements.txt
└── serviceAccountKey.json
```

---

##  Installation

### 1. Cloner le projet

```bash
git clone https://github.com/Imane-El-Qoraychy/LinkAI_MobileApp.git
cd LinkAI_MobileApp
```

### 2. Installation du frontend

```bash
cd mobile
npm install
```

### 3. Installation du backend

```bash
cd backend
pip install -r requirements.txt
```

---

##  Lancer le Frontend

Depuis le dossier mobile :

```bash
cd mobile

npx expo start
```

Puis scanner le QR Code avec Expo Go.

---

##  Lancer le Backend

Depuis le dossier backend :

```bash
cd backend

venv\Scripts\activate

uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

API disponible sur :

```text
http://localhost:8000
```

Documentation Swagger :

```text
http://localhost:8000/docs
```

---

##  Exposer le Backend avec Ngrok

Depuis le dossier Ngrok :

```bash
cd ngrok

.\ngrok.exe http 8000
```

Ngrok générera une URL publique du type :

```text
https://xxxxx.ngrok-free.app
```

Cette URL doit être utilisée dans la configuration du frontend pour accéder au backend depuis un appareil mobile.

---

##  Variables d'environnement

---

###  Backend (.env)

```env
MONGODB_URL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FIREBASE_CREDENTIALS_PATH=
FIREBASE_PROJECT_ID=

AGORA_APP_ID=
AGORA_APP_CERTIFICATE=
AGORA_TOKEN_EXPIRY_SECONDS=

GROQ_API_KEY=
```
###  Frontend Mobile (.env)
```env
EXPO_PUBLIC_API_URL=
EXPO_PUBLIC_WS_URL=
EXPO_PUBLIC_AGORA_APP_ID=

```

##  Fonctionnalités

### Réseau social

* Création de profil
* Abonnements
* Publications
* Likes
* Commentaires
* Feed personnalisé

### Stories

* Création de stories
* Expiration automatique via MongoDB TTL

### Messagerie

* Messages texte
* Images
* Messages vocaux
* Réactions
* Confirmation de lecture

### Temps réel

* WebSocket
* Notifications instantanées
* Statut de saisie
* Appels entrants

### Appels

* Audio
* Vidéo
* Agora RTC

### Intelligence artificielle

* Assistant conversationnel
* Intégration Groq API
* Modèle LLaMA 3

---

##  Tests réalisés

Les fonctionnalités suivantes ont été testées :

* Authentification
* Gestion des sessions
* Publications
* Stories
* Feed
* Profils
* Abonnements
* Messagerie
* Messages vocaux
* Appels audio
* Appels vidéo
* Assistant IA

---

##  Limites actuelles

* MVP académique
* Déploiement cloud en cours
* Pas encore de tests automatisés
* Pas encore de tests de charge
* Validation partielle des notifications push

---

##  Perspectives

* Déploiement public
* Version iOS
* Notifications push complètes
* Tests automatisés
* Tests de charge
* Recommandations IA
* Mode hors ligne
* Cache local
* Tableau de bord analytique

---
## Repository:
https://github.com/Imane-El-Qoraychy/LinkAI_MobileApp

## Video:
https://drive.google.com/file/d/1ocBXs0BaoZ4I9lTvuOiZKWqsxo3IrTgq/view?usp=sharing


##  Auteurs

- Amina El Moubtahij
- Imane El Qoraychy

LinkAI © 2026
