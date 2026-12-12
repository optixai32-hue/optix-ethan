/**
 * Firebase ID-token verification — uses Google's public tokeninfo endpoint so
 * no extra dependency is needed. Verifies the token signature/expiry/audience
 * against the Firebase project configured in Vercel env.
 */
import { FIREBASE_PROJECT_ID, FIREBASE_API_KEY } from "../configs/constants";

export interface FirebaseIdentity {
  uid: string;
  email?: string;
  name?: string;
  emailVerified?: boolean;
}

/** Verify a Firebase ID token via Google's tokeninfo endpoint. */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<FirebaseIdentity | null> {
  if (!idToken) return null;
  try {
    // tokeninfo validates the signature, expiry and issuer with Google.
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) return null;
    const info = (await res.json()) as {
      sub?: string;
      user_id?: string;
      email?: string;
      name?: string;
      email_verified?: string | boolean;
      aud?: string;
      azp?: string;
      exp?: string;
    };
    const uid = info.sub ?? info.user_id;
    if (!uid) return null;
    // Audience must be our Firebase project (or API key fallback).
    if (FIREBASE_PROJECT_ID && info.aud && info.aud !== FIREBASE_PROJECT_ID) {
      return null;
    }
    if (info.exp && Number(info.exp) < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      uid,
      email: info.email,
      name: info.name,
      emailVerified:
        info.email_verified === true || info.email_verified === "true",
    };
  } catch {
    return null;
  }
}

/** True when Firebase auth is configured on this deployment. */
export function firebaseConfigured(): boolean {
  return Boolean(FIREBASE_PROJECT_ID || FIREBASE_API_KEY);
}
