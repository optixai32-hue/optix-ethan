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

/** Verify a Firebase ID token via Firebase Identity Toolkit (accounts:lookup).
 *  The `oauth2.googleapis.com/tokeninfo` endpoint is for Google OAuth tokens,
 *  not Firebase ID tokens — using it rejects every valid Firebase sign-in. */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<FirebaseIdentity | null> {
  if (!idToken || !FIREBASE_API_KEY) return null;
  try {
    // Firebase Identity Toolkit validates the ID token signature + expiry.
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        displayName?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    const uid = user?.localId;
    if (!uid) return null;
    return {
      uid,
      email: user.email,
      name: user.displayName,
      emailVerified: user.emailVerified === true,
    };
  } catch {
    return null;
  }
}

/** True when Firebase auth is configured on this deployment. */
export function firebaseConfigured(): boolean {
  return Boolean(FIREBASE_PROJECT_ID || FIREBASE_API_KEY);
}
