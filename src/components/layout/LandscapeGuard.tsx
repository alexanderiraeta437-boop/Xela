"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

function isPortraitMobile(): boolean {
  if (typeof window === "undefined") return false;
  const isPortrait = window.matchMedia("(orientation: portrait)").matches;
  const isMobileWidth = window.innerWidth < 900;
  const isNative = !!(
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor?.isNativePlatform?.();
  return isPortrait && isMobileWidth && !isNative;
}

export function LandscapeGuard() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const check = () => setShow(isPortraitMobile());
    check();

    const mq = window.matchMedia("(orientation: portrait)");
    mq.addEventListener("change", check);
    window.addEventListener("resize", check);
    return () => {
      mq.removeEventListener("change", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[9800] flex flex-col items-center justify-center gap-6 px-8 text-center"
      style={{ background: "#050507" }}
    >
      {/* Rotating phone icon */}
      <div
        className="animate-[spin_3s_linear_infinite]"
        style={{ color: "#00F0FF" }}
      >
        <RotateCcw
          style={{
            width: 64,
            height: 64,
            filter: "drop-shadow(0 0 16px #00F0FF)",
          }}
        />
      </div>

      <div>
        <p
          className="font-mono text-xl font-black uppercase tracking-widest"
          style={{ color: "#00F0FF", textShadow: "0 0 14px #00F0FF" }}
        >
          Gira tu teléfono
        </p>
        <p className="mt-2 text-sm text-zinc-400">
          Duelo Extremo se juega en modo horizontal
        </p>
      </div>

      {/* Animated arrow */}
      <div
        className="animate-bounce text-4xl"
        style={{ color: "#DC143C", textShadow: "0 0 10px #DC143C" }}
      >
        ↻
      </div>
    </div>
  );
}
