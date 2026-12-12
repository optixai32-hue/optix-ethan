"use client";

/** Firebase client — real authentication with the Firebase project configured
 *  on Vercel (NEXT_PUBLIC_FIREBASE_*). */
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function firebaseEnabled(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

function getFirebaseAuth(): Auth {
  if (!firebaseEnabled()) {
    throw new Error("Firebase is not configured");
  }
  if (!app) {
    app = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
  }
  if (!auth) auth = getAuth(app);
  return auth;
}

/** Sign in with Google via Firebase and return the ID token. */
export async function signInWithGoogleFirebase(): Promise<string> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  return credential.user.getIdToken();
}

/** Sign in with GitHub via Firebase and return the ID token. */
export async function signInWithGitHubFirebase(): Promise<string> {
  const auth = getFirebaseAuth();
  const provider = new GithubAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  return credential.user.getIdToken();
}

/** Sign in with email/password via Firebase and return the ID token. */
export async function signInWithEmailFirebase(
  email: string,
  password: string,
): Promise<string> {
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user.getIdToken();
}

/** Register with email/password via Firebase and return the ID token. */
export async function signUpWithEmailFirebase(
  email: string,
  password: string,
): Promise<string> {
  const auth = getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  return credential.user.getIdToken();
}

/** Exchange a Firebase ID token for a local Nelth-IA session (cookie).
 *  Throws the server's error detail so the UI can show the real cause. */
export async function authenticateWithFirebase(idToken: string): Promise<boolean> {
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken }),
    credentials: "include",
  });
  if (res.ok) return true;
  const body = await res.json().catch(() => ({}));
  const detail = body?.detail ?? body?.message ?? `HTTP ${res.status}`;
  throw new Error(`Firebase authentication failed: ${detail}`);
}

/** Human-readable message for Firebase auth errors, including the common
 *  invalid-continue-uri case (domain not authorized in Firebase Console). */
export function firebaseErrorMessage(exc: unknown): string {
  const raw = exc instanceof Error ? exc.message : String(exc);
  const code = raw.match(/auth\/([a-z-]+)/i)?.[1] ?? "";
  if (code === "invalid-continue-uri" || /invalid-continue-uri/i.test(raw)) {
    return [
      "Ce domaine n'est pas autorisé dans Firebase.",
      "Ajoutez nelth-ai.vercel.app dans Firebase Console → Authentication → Settings → Authorized domains.",
    ].join(" ");
  }
  if (code === "popup-closed-by-user") return "Connexion annulée.";
  if (code === "unauthorized-domain") {
    return "Domaine non autorisé : ajoutez-le dans Firebase Console → Authentication → Authorized domains.";
  }
  return raw || "Firebase authentication failed";
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

export type { User as FirebaseUser };
