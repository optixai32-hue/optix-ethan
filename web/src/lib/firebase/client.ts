"use client";

/** Firebase client — real authentication with the Firebase project configured
 *  on Vercel (NEXT_PUBLIC_FIREBASE_*). */
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  linkWithCredential,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  signOut,
  type Auth,
  type AuthCredential,
  type AuthProvider,
  type User,
  type AuthError,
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

type AccountExistsError = AuthError & {
  email?: string;
  credential?: AuthCredential | null;
};

/** Email carried by an account-exists error (top-level or in the token response). */
function errorEmail(err: AccountExistsError): string | undefined {
  if (err.email) return err.email;
  const tokenResponse = (err.customData as unknown as
    | Record<string, unknown>
    | undefined)?._tokenResponse as { email?: string } | undefined;
  return tokenResponse?.email;
}

/**
 * Pending credential from an account-exists error. The modular SDK does
 * NOT expose `error.credential` — the credential lives in
 * `error.customData._tokenResponse` and must be extracted with the
 * attempted provider's `credentialFromError()`.
 */
function pendingCredentialFromError(
  provider: AuthProvider,
  err: AccountExistsError,
): AuthCredential | null {
  if (provider.providerId === "github.com") {
    return GithubAuthProvider.credentialFromError(err);
  }
  if (provider.providerId === "google.com") {
    return GoogleAuthProvider.credentialFromError(err);
  }
  return err.credential ?? null;
}

function popupProviderForMethod(method: string): AuthProvider | null {
  if (method === "google.com") return new GoogleAuthProvider();
  if (method === "github.com") return new GithubAuthProvider();
  return null;
}

/**
 * Sign in with a popup provider, resolving
 * `auth/account-exists-with-different-credential` automatically:
 * if the email already belongs to another OAuth provider, sign in with
 * that provider, then link the pending credential to that account.
 * A password-owned email cannot be resolved by popup — the original
 * error is rethrown so the UI can direct the user to the email form.
 */
async function signInWithPopupResolvingConflict(
  provider: AuthProvider,
): Promise<string> {
  const auth = getFirebaseAuth();
  try {
    const credential = await signInWithPopup(auth, provider);
    return credential.user.getIdToken();
  } catch (exc) {
    const err = exc as AccountExistsError;
    if (err?.code !== "auth/account-exists-with-different-credential") {
      throw exc;
    }
    const pendingCredential = pendingCredentialFromError(provider, err);
    if (!pendingCredential) {
      throw exc;
    }
    const conflictEmail = errorEmail(err);
    // With email-enumeration protection enabled, Firebase returns no
    // sign-in methods at all. In that case fall back to the other OAuth
    // provider (the only popup alternative to the one just attempted).
    let methods: string[] = [];
    if (conflictEmail) {
      try {
        methods = await fetchSignInMethodsForEmail(auth, conflictEmail);
      } catch {
        methods = [];
      }
    }
    const knownMethod = methods.find(
      (m) => m !== pendingCredential.providerId && popupProviderForMethod(m),
    );
    const otherOAuthMethod =
      pendingCredential.providerId === "google.com"
        ? "github.com"
        : pendingCredential.providerId === "github.com"
          ? "google.com"
          : null;
    const usedInferredFallback = !knownMethod && methods.length === 0;
    const existingMethod =
      knownMethod ?? (usedInferredFallback ? otherOAuthMethod : null);
    if (!existingMethod) throw exc;
    const existingProvider = popupProviderForMethod(existingMethod)!;
    let existing: Awaited<ReturnType<typeof signInWithPopup>>;
    try {
      existing = await signInWithPopup(auth, existingProvider);
    } catch (secondExc) {
      const secondCode = (secondExc as AuthError)?.code;
      if (
        usedInferredFallback &&
        secondCode === "auth/account-exists-with-different-credential"
      ) {
        // Neither OAuth provider owns this email — it must be a
        // password account, which no popup can unlock.
        throw new Error(
          "Un compte existe déjà avec cet email via email/mot de passe. Connectez-vous avec le formulaire email/mot de passe ci-dessous.",
        );
      }
      throw secondExc;
    }
    if (
      conflictEmail &&
      existing.user.email &&
      existing.user.email.toLowerCase() !== conflictEmail.toLowerCase()
    ) {
      await signOut(auth).catch(() => undefined);
      throw exc;
    }
    try {
      await linkWithCredential(existing.user, pendingCredential);
    } catch (linkExc) {
      const linkCode = (linkExc as AuthError)?.code;
      // Already linked / credential in use by this same account: signing
      // in with the existing provider is enough to proceed.
      if (
        linkCode !== "auth/provider-already-linked" &&
        linkCode !== "auth/credential-already-in-use"
      ) {
        throw linkExc;
      }
    }
    return existing.user.getIdToken(true);
  }
}

/** Sign in with Google via Firebase and return the ID token. */
export async function signInWithGoogleFirebase(): Promise<string> {
  return signInWithPopupResolvingConflict(new GoogleAuthProvider());
}

/** Sign in with GitHub via Firebase and return the ID token. */
export async function signInWithGitHubFirebase(): Promise<string> {
  return signInWithPopupResolvingConflict(new GithubAuthProvider());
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
  if (code === "account-exists-with-different-credential") {
    return "Un compte existe déjà avec cet email via un autre fournisseur. Connectez-vous avec le fournisseur d'origine de ce compte (Google, GitHub ou email/mot de passe).";
  }
  if (code === "popup-blocked") {
    return "Popup bloquée par le navigateur : autorisez les popups pour ce site, puis réessayez.";
  }
  if (code === "popup-closed-by-user") return "Connexion annulée.";
  if (code === "unauthorized-domain") {
    return "Domaine non autorisé : ajoutez-le dans Firebase Console → Authentication → Authorized domains.";
  }
  return raw || "Firebase authentication failed";
}

/** If a sign-in failed because the email belongs to another provider, resolve
 *  which provider owns it so we can tell the user exactly what to use. */
export async function resolveExistingProvider(
  exc: unknown,
): Promise<string | null> {
  const err = exc as AccountExistsError;
  if (err?.code !== "auth/account-exists-with-different-credential") return null;
  const email = errorEmail(err);
  if (!email) return null;
  try {
    const methods = await fetchSignInMethodsForEmail(getFirebaseAuth(), email);
    const method = methods[0] ?? "";
    if (method.includes("google")) return "Google";
    if (method.includes("github")) return "GitHub";
    if (method.includes("password")) return "email/mot de passe";
    return method || null;
  } catch {
    return null;
  }
}

/** Build the best user-facing message for a Firebase sign-in error, resolving
 *  account-exists-with-different-credential to the actual provider. */
export async function firebaseErrorMessageAsync(exc: unknown): Promise<string> {
  const provider = await resolveExistingProvider(exc);
  if (provider) {
    return `Un compte existe déjà avec cet email via ${provider}. Connectez-vous d’abord avec ${provider}.`;
  }
  return firebaseErrorMessage(exc);
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

export type { User as FirebaseUser };
