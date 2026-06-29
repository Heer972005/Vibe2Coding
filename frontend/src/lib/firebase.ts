import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID,
};

// Auto-detect mock mode if keys are missing or contain mock placeholders
export const IS_MOCK_MODE = 
  !firebaseConfig.apiKey ||
  firebaseConfig.apiKey.startsWith("mock_") ||
  firebaseConfig.apiKey.startsWith("your_");

let app;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (!IS_MOCK_MODE) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    console.log("Firebase client successfully initialized.");
  } catch (error) {
    console.error("Firebase client initialization failed, falling back to mock mode:", error);
  }
} else {
  console.log("Running frontend in Mock Authentication Mode.");
}

export { app, auth, db };
