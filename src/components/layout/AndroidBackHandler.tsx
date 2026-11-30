"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { AlertTriangle, Power } from "lucide-react";
import { soundManager } from "@/game/SoundManager";
import { leaveRoom } from "@/lib/rtdb";
import { useGameStore } from "@/stores/useGameStore";
import { Button } from "@/components/ui/button";

const SECONDARY_ROUTES = [
  "/shop",
  "/fighters",
  "/ranking",
  "/profile",
  "/create-room",
  "/join-room",
  "/legal",
  "/register",
  "/recover",
];

const EXIT_ROUTES = ["/dashboard", "/login", "/"];

/**
 * Listener global para el botón "Atrás" nativo de Android (@capacitor/app / backbutton / popstate).
 * - Cierra primero cualquier modal abierto.
 * - En rutas secundarias navega dentro de la app hacia `/dashboard` (o `router.back()` en `/legal/*`).
 * - En `/fight` pide confirmación antes de abandonar el combate.
 * - En `/dashboard`, `/login` o `/` muestra modal estético de confirmación para salir de Duelo Extremo.
 */
export function AndroidBackHandler() {
  const pathname = usePathname();
  const router = useRouter();

  const pathnameRef = useRef(pathname);
  const guardPushedRef = useRef(false);

  const [confirmExitApp, setConfirmExitApp] = useState(false);
  const [confirmLeaveFight, setConfirmLeaveFight] = useState(false);

  const confirmExitRef = useRef(confirmExitApp);
  const confirmLeaveFightRef = useRef(confirmLeaveFight);

  useEffect(() => {
    confirmExitRef.current = confirmExitApp;
  }, [confirmExitApp]);

  useEffect(() => {
    confirmLeaveFightRef.current = confirmLeaveFight;
  }, [confirmLeaveFight]);

  useEffect(() => {
    pathnameRef.current = pathname;
    if (pathname !== "/fight") {
      setConfirmLeaveFight(false);
    }
    setConfirmExitApp(false);
  }, [pathname]);

  const isNativeAndroid = useCallback((): boolean => {
    if (typeof window === "undefined") return false;
    if (Capacitor.isNativePlatform()) return true;
    return /Android/i.test(navigator.userAgent);
  }, []);

  const exitNativeApp = useCallback(() => {
    setConfirmExitApp(false);
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.exitApp();
      return;
    }
    if (typeof window !== "undefined") {
      window.close();
    }
  }, []);

  const leaveFightConfirmed = useCallback(async () => {
    setConfirmLeaveFight(false);
    soundManager.stopBattleBgm();
    const { mode, roomCode, role, resetFightState } = useGameStore.getState();
    if (mode === "multiplayer" && roomCode && role) {
      try {
        await leaveRoom(roomCode, role);
      } catch {
        // Ignorar error de red al salir
      }
    }
    resetFightState();
    router.replace("/dashboard");
  }, [router]);

  const handleBackAction = useCallback(() => {
    if (confirmExitRef.current) {
      setConfirmExitApp(false);
      return;
    }

    if (confirmLeaveFightRef.current) {
      setConfirmLeaveFight(false);
      return;
    }

    // 1. Si hay algún modal abierto (LegalModal, etc.), cerrarlo primero
    if (typeof document !== "undefined") {
      const openDialog = document.querySelector<HTMLElement>('[role="dialog"]');
      if (openDialog) {
        const closeBtn = openDialog.querySelector<HTMLButtonElement>(
          'button[aria-label*="Cerrar" i], button[data-modal-close]'
        );
        if (closeBtn) {
          closeBtn.click();
          return;
        }
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
        );
        return;
      }
    }

    const currentPath = pathnameRef.current || "/";

    // 2. Si está en /fight, pedir confirmación para abandonar el combate
    if (currentPath === "/fight") {
      const { lastResult } = useGameStore.getState();
      if (!lastResult) {
        setConfirmLeaveFight(true);
        return;
      }
      void leaveFightConfirmed();
      return;
    }

    // 3. Si está en una ruta secundaria, navegar dentro de la app
    if (SECONDARY_ROUTES.some((route) => currentPath.startsWith(route))) {
      if (currentPath.startsWith("/legal") && typeof window !== "undefined" && window.history.length > 1) {
        router.back();
      } else {
        router.push("/dashboard");
      }
      return;
    }

    // 4. SOLO en pantalla raíz (/dashboard, /login o /), mostrar modal de salida
    if (EXIT_ROUTES.includes(currentPath)) {
      setConfirmExitApp(true);
      return;
    }

    router.push("/dashboard");
  }, [leaveFightConfirmed, router]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const shouldGuardPopState =
      (!Capacitor.isNativePlatform() && isNativeAndroid()) ||
      pathname === "/fight";
    if (shouldGuardPopState && !guardPushedRef.current) {
      window.history.pushState({ xelaBackGuard: true }, "");
      guardPushedRef.current = true;
    }

    const onPopState = () => {
      if (Capacitor.isNativePlatform()) return;
      if (!isNativeAndroid() && pathnameRef.current !== "/fight") return;
      guardPushedRef.current = false;
      window.history.pushState({ xelaBackGuard: true }, "");
      guardPushedRef.current = true;
      handleBackAction();
    };

    const onCordovaBackButton = (e: Event) => {
      e.preventDefault();
      handleBackAction();
    };

    window.addEventListener("popstate", onPopState);
    document.addEventListener("backbutton", onCordovaBackButton, false);

    let removeCapListener: (() => void) | null = null;
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener("backButton", () => {
        handleBackAction();
      })
        .then((handle) => {
          removeCapListener = () => {
            void handle.remove();
          };
        })
        .catch(() => {
          // Ignorar si el plugin nativo no está registrado en este entorno
        });
    }

    return () => {
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("backbutton", onCordovaBackButton, false);
      if (removeCapListener) {
        removeCapListener();
      }
    };
  }, [handleBackAction, isNativeAndroid, pathname]);

  return (
    <>
      {/* Modal estético de confirmación de salida en pantalla raíz */}
      {confirmExitApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-cyan-400/30 bg-[#0B0B12] p-6 text-center shadow-[0_0_40px_rgba(34,211,238,0.18)]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-cyan-400/35 bg-cyan-400/15 text-cyan-300">
              <Power className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              ¿Seguro que quieres salir de Duelo Extremo?
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400">
              Tu progreso y tus Xela Coins están guardados de forma segura.
            </p>
            <div className="mt-5 flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmExitApp(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="flex-1"
                onClick={exitNativeApp}
              >
                Salir
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación al intentar salir de un combate activo con el botón Atrás */}
      {confirmLeaveFight && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0B0B10] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              ¿Salir del combate?
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400">
              Hay una batalla en curso. Si sales ahora volverás al Dashboard y se cancelará el combate.
            </p>
            <div className="mt-5 flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmLeaveFight(false)}
              >
                Continuar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="flex-1"
                onClick={() => void leaveFightConfirmed()}
              >
                Salir
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
