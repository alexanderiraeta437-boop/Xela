"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { soundManager } from "@/game/SoundManager";

const LOBBY_AUDIO_ROUTES = [
  "/dashboard",
  "/fighters",
  "/ranking",
  "/profile",
  "/shop",
  "/create-room",
  "/join-room",
];

/**
 * Sincroniza SoundManager (Howler.js .mp3) entre el Lobby (`lobby_bgm.mp3`) y la Arena (`/fight`).
 */
export function MainAudioManager() {
  const pathname = usePathname();

  useEffect(() => {
    const isLobbyRoute = LOBBY_AUDIO_ROUTES.some((route) =>
      pathname?.startsWith(route)
    );

    if (isLobbyRoute) {
      soundManager.stopBattleBgm();
      soundManager.startLobbyBgm();
    } else if (pathname?.startsWith("/fight")) {
      soundManager.stopLobbyBgm();
    }
  }, [pathname]);

  useEffect(() => {
    const handleUnlock = () => {
      soundManager.unlock();
      const isLobbyRoute = LOBBY_AUDIO_ROUTES.some((route) =>
        pathname?.startsWith(route)
      );
      if (isLobbyRoute && soundManager.getState().activeBgm === "none") {
        soundManager.startLobbyBgm();
      }
    };

    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, [pathname]);

  return null;
}
