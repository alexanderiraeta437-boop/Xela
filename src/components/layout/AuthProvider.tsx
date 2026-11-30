"use client";

import React, { useState, useCallback } from "react";
import { useAuthSync } from "@/hooks/useAuth";
import { LoadingScreen } from "@/components/loading/LoadingScreen";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  useAuthSync();
  const [loadingDone, setLoadingDone] = useState(false);

  const handleReady = useCallback(() => {
    setLoadingDone(true);
  }, []);

  return (
    <>
      {!loadingDone && <LoadingScreen onReady={handleReady} />}
      <div
        style={{
          visibility: loadingDone ? "visible" : "hidden",
          pointerEvents: loadingDone ? "auto" : "none",
        }}
      >
        {children}
      </div>
    </>
  );
}
