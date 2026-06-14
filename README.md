# GLIM Tracking System

Attendance tracking system with QR codes, analytics, and export.

## Stack
- **Frontend**: Vanilla HTML/CSS/JS → Firebase Hosting
- **Backend**: Node.js + Express → Render.com (free tier)
- **Database**: Firebase Firestore

---

## Deploy Tonight (Step-by-Step)

### 1. Firebase Project Setup
1. Go to https://console.firebase.google.com
2. Create a new project (or use existing)
3. Enable **Firestore** (Build → Firestore Database → Start in test mode)
4. Go to **Project Settings → Service Accounts → Generate new private key**
5. Download the JSON file — this is your `serviceAccountKey.json`

### 2. Deploy Backend to Render
1. Go to https://render.com and create a free account
2. New → Web Service → connect your GitHub repo (push the `backend/` folder)
3. Set:
   - Build command: `npm install`
   - Start command: `node index.js`
4. Add environment variable:
   - Key: `FIREBASE_SERVICE_ACCOUNT_JSON`
   - Value: paste the **entire contents** of your `serviceAccountKey.json`
5. Deploy — Render gives you a URL like `https://glim-backend.onrender.com`

### 3. Connect Frontend to Backend
Edit `frontend/index.html` line with `window.GLIM_API`:
```html
<script>window.GLIM_API = "https://glim-backend.onrender.com/api";</script>
```

### 4. Deploy Frontend to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # select your project, public dir = frontend
firebase deploy
```

Your app is live at `https://your-project.web.app` 🎉

---

## Local Development

### Backend
```bash
cd backend
npm install
# Add your service account:
# Either set FIREBASE_SERVICE_ACCOUNT_JSON env var
# OR download serviceAccountKey.json and update config/firebase.js
node index.js
# Runs on http://localhost:3000
```

### Frontend
Just open `frontend/index.html` in a browser (make sure backend is running).

---

## Firestore Collections
- `members` — registered members with QR IDs
- `events` — events/sessions
- `attendance` — attendance records linked to member + event

## Features
- ✅ Member registration with auto-generated GLIM QR ID
- ✅ QR ID card (download, print, share)
- ✅ Event management with session QR codes
- ✅ Manual attendance marking with member search
- ✅ QR code scanning for self check-in
- ✅ Analytics dashboard with charts
- ✅ PDF and Excel report export
- ✅ First-time visitor tracking
- ✅ Responsive mobile UI
- ✅ Purple/cyan GLIM theme
