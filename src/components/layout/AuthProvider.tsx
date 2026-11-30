"use client";

import React, { useState, useCallback, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { useAuthSync } from "@/hooks/useAuth";
import { LoadingScreen } from "@/components/loading/LoadingScreen";
import { UpdateModal } from "@/components/lobby/UpdateModal";

const PUBLIC_SEO_ROUTES = ["/", "/legal/terminos", "/legal/privacidad", "/legal/cookies"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  useAuthSync();
  const pathname = usePathname();
  const [loadingDone, setLoadingDone] = useState(false);
  const [isNative, setIsNative] = useState<boolean | null>(null);

  useEffect(() => {
    setIsNative(Capacitor.isNativePlatform());
  }, []);

  const handleReady = useCallback(() => {
    setLoadingDone(true);
  }, []);

  const isPublicWebRoute = PUBLIC_SEO_ROUTES.some((route) =>
    route === "/" ? pathname === "/" : pathname?.startsWith(route)
  );

  // En navegador web sobre la landing (/) o rutas legales, mostrar contenido SEO directo sin bloquear con pantalla de carga
  const shouldShowLoadingScreen =
    !loadingDone &&
    (isNative === true || (isNative === false && !isPublicWebRoute));

  return (
    <>
      {isNative && <UpdateModal />}
      {shouldShowLoadingScreen && <LoadingScreen onReady={handleReady} />}
      <div
        style={{
          visibility: shouldShowLoadingScreen ? "hidden" : "visible",
          pointerEvents: shouldShowLoadingScreen ? "none" : "auto",
        }}
      >
        {children}
      </div>
    </>
  );
}
