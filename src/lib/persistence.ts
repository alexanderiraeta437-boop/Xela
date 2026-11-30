"use client";

import { browserLocalPersistence, setPersistence } from "firebase/auth";
import { enableIndexedDbPersistence } from "firebase/firestore";
import { auth, db } from "./firebase";

let persistencePromise: Promise<void> | null = null;

/**
 * Configura `browserLocalPersistence` en Firebase Auth y
 * `enableIndexedDbPersistence` en Firestore para soporte completo online/offline
 * sin modificar `src/lib/firebase.ts`.
 */
export function ensureFirebasePersistence(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  if (!persistencePromise) {
    persistencePromise = (async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch (err) {
        console.warn("No se pudo configurar browserLocalPersistence:", err);
      }

      try {
        await enableIndexedDbPersistence(db);
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        if (code !== "failed-precondition" && code !== "unimplemented") {
          console.warn("No se pudo habilitar IndexedDB persistence:", err);
        }
      }
    })();
  }

  return persistencePromise;
}
