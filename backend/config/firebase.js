const admin = require("firebase-admin");

// Set GOOGLE_APPLICATION_CREDENTIALS env var to your service account JSON path
// OR paste your serviceAccount JSON directly here for local dev:
// const serviceAccount = require("./serviceAccountKey.json");

let db;

function getDb() {
  if (!db) {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: process.env.FIREBASE_SERVICE_ACCOUNT_JSON
          ? admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))
          : admin.credential.applicationDefault(),
        databaseURL: process.env.FIREBASE_DATABASE_URL,
      });
    }
    db = admin.firestore();
  }
  return db;
}

module.exports = { getDb };
