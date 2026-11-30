import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { auth } from "./firebase";
import { ensureUserProfile } from "./firestore";
import { ensureFirebasePersistence } from "./persistence";
import { clearCachedSession } from "./session";
import { getFirebaseAuthErrorMessage } from "./utils";
import { useAuthStore } from "@/stores/useAuthStore";

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

/**
 * Registra un nuevo usuario con correo y contraseña y crea su perfil en Firestore.
 */
export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  await ensureFirebasePersistence();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const cleanName = displayName.trim() || email.split("@")[0] || "Luchador";

  await updateProfile(credential.user, { displayName: cleanName });
  const profile = await ensureUserProfile(credential.user, cleanName);
  useAuthStore.getState().setUser(credential.user);
  useAuthStore.getState().setProfile(profile);

  return credential.user;
}

/**
 * Inicia sesión con correo y contraseña y actualiza la fecha de último acceso.
 */
export async function loginWithEmail(
  email: string,
  password: string
): Promise<User> {
  await ensureFirebasePersistence();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const profile = await ensureUserProfile(credential.user);
  useAuthStore.getState().setUser(credential.user);
  useAuthStore.getState().setProfile(profile);
  return credential.user;
}

/**
 * Inicia sesión con Google y sincroniza el perfil en Firestore.
 * - En APK Android (`Capacitor.isNativePlatform()`): usa `signInWithRedirect`.
 * - En Web: intenta `signInWithPopup` y si el navegador bloquea el popup hace fallback a `signInWithRedirect`.
 */
export async function loginWithGoogle(): Promise<User | null> {
  await ensureFirebasePersistence();

  if (Capacitor.isNativePlatform()) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }

  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const profile = await ensureUserProfile(credential.user);
    useAuthStore.getState().setUser(credential.user);
    useAuthStore.getState().setProfile(profile);
    return credential.user;
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code: unknown }).code)
        : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment" ||
      code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

/**
 * Completa el flujo pendiente de `signInWithRedirect` al cargar Login/Register.
 */
export async function completeGoogleRedirectLogin(): Promise<User | null> {
  await ensureFirebasePersistence();
  const result = await getRedirectResult(auth);
  if (!result?.user) {
    return null;
  }
  const profile = await ensureUserProfile(result.user);
  useAuthStore.getState().setUser(result.user);
  useAuthStore.getState().setProfile(profile);
  return result.user;
}

/**
 * Traduce errores específicos de Google Sign-In (incluyendo SHA-1/WebView en Android).
 */
export function getGoogleAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message: unknown }).message)
      : "";

  if (
    code === "auth/unauthorized-domain" ||
    code === "auth/internal-error" ||
    /sha-?1|developer_error|10:|redirect_uri_mismatch/i.test(message)
  ) {
    return "No se pudo completar Google Sign-In en este entorno. Verifica que el SHA-1 de Android y el dominio autorizado estén configurados en Firebase Console, o inicia sesión con correo.";
  }

  if (code === "auth/popup-blocked") {
    return "El navegador bloqueó la ventana emergente. Redirigiendo a Google...";
  }

  return getFirebaseAuthErrorMessage(error);
}

/**
 * Envía un correo de recuperación de contraseña.
 */
export async function recoverPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Cierra la sesión actual del usuario limpiando `xela_cached_session`
 * y haciendo `signOut` en Firebase (funciona incluso sin conexión).
 */
export async function signOutUser(): Promise<void> {
  clearCachedSession();
  useAuthStore.getState().reset();
  try {
    await firebaseSignOut(auth);
  } catch {
    // Permitir cierre de sesión limpio aunque no haya conexión
  }
}
