"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { GameLogo } from "@/components/ui/GameLogo";
import { soundManager, AUDIO_ASSET_URLS } from "@/game/SoundManager";

const TIPS = [
  "Consejo: Usa el botón K.O. cuando tu barra de energía esté llena.",
  "Consejo: Presiona J / Z para golpes rápidos y encadenar combos.",
  "Consejo: Usa el bloqueo para reducir el daño de ataques fuertes.",
  "Consejo: El primero en ganar 2 rondas se lleva la victoria del duelo.",
  "Consejo: Juega offline vs IA; tu progreso se sincroniza al reconectarte.",
];

const CHARACTER_SPRITE_URLS = [
  "/characters/kai.svg",
  "/characters/nova.svg",
  "/characters/rex.svg",
  "/characters/lyra.svg",
  "/characters/blaze.svg",
  "/characters/echo.svg",
  "/characters/vex.svg",
  "/characters/aether.svg",
];

interface LoadingScreenProps {
  onReady: () => void;
}

export function LoadingScreen({ onReady }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const doneRef = useRef(false);

  /* Rotación sutil de consejo en una sola línea */
  useEffect(() => {
    const id = setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  /* Desbloqueo y disparo de intro.mp3 al primer toque/tecla */
  useEffect(() => {
    const handleUnlock = () => {
      soundManager.unlock();
      soundManager.playIntro();
    };
    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  const runLoad = useCallback(async () => {
    if (doneRef.current) return;

    // Disparar intro.mp3 al iniciar la pantalla de carga
    soundManager.playIntro();

    const audioCount = AUDIO_ASSET_URLS.length;
    await soundManager.preloadAll((loaded: number) => {
      const pct = Math.round((loaded / audioCount) * 70);
      setProgress(pct);
    });

    let spriteLoaded = 0;
    await Promise.allSettled(
      CHARACTER_SPRITE_URLS.map(
        (url) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = img.onerror = () => {
              spriteLoaded++;
              const pct =
                70 + Math.round((spriteLoaded / CHARACTER_SPRITE_URLS.length) * 28);
              setProgress(pct);
              resolve();
            };
            img.src = url;
          })
      )
    );

    setProgress(100);

    if (doneRef.current) return;
    doneRef.current = true;

    await new Promise((r) => setTimeout(r, 450));
    soundManager.startLobbyBgm();
    onReady();
  }, [onReady]);

  useEffect(() => {
    void runLoad();
  }, [runLoad]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col justify-between overflow-hidden bg-[#060912] px-5 py-5 select-none sm:px-10 sm:py-7"
      onPointerDown={() => {
        soundManager.unlock();
        soundManager.playIntro();
      }}
    >
      {/* ── Fondo ilustrado cyber-arena en SVG (luna llena, horizonte nocturno, rascacielos neón y X iluminada) ── */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#04060D" />
            <stop offset="55%" stopColor="#0A1022" />
            <stop offset="100%" stopColor="#070910" />
          </linearGradient>
          <radialGradient id="moonGlow" cx="50%" cy="32%" r="28%">
            <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.95" />
            <stop offset="30%" stopColor="#94A3B8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0A1022" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cyanClash" cx="12%" cy="55%" r="55%">
            <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#00F0FF" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#00F0FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="crimsonClash" cx="88%" cy="55%" r="55%">
            <stop offset="0%" stopColor="#FF1E42" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#FF1E42" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FF1E42" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="floorGrid" x1="0" y1="680" x2="0" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0A0E17" />
            <stop offset="100%" stopColor="#04050A" />
          </linearGradient>
        </defs>

        {/* Cielo nocturno */}
        <rect width="1600" height="900" fill="url(#skyGrad)" />

        {/* Resplandores de choque lateral */}
        <rect width="1600" height="900" fill="url(#cyanClash)" />
        <rect width="1600" height="900" fill="url(#crimsonClash)" />

        {/* Luna llena futurista */}
        <circle cx="800" cy="285" r="240" fill="url(#moonGlow)" />
        <circle cx="800" cy="285" r="102" fill="#E2E8F0" opacity="0.16" />
        <circle cx="800" cy="285" r="88" fill="#F8FAFC" opacity="0.18" />

        {/* Emblema X iluminado en el centro del fondo */}
        <g opacity="0.26">
          <path d="M620 140 L670 140 L980 560 L930 560 Z" fill="#00F0FF" />
          <path d="M980 140 L930 140 L620 560 L670 560 Z" fill="#FF1E42" />
        </g>

        {/* Siluetas de rascacielos con luces neón */}
        <g fill="#080C18">
          <rect x="30" y="340" width="110" height="350" />
          <rect x="160" y="260" width="130" height="430" />
          <rect x="310" y="380" width="95" height="310" />
          <rect x="430" y="300" width="120" height="390" />
          <rect x="1050" y="310" width="120" height="380" />
          <rect x="1195" y="370" width="95" height="320" />
          <rect x="1310" y="250" width="135" height="440" />
          <rect x="1465" y="330" width="110" height="360" />
        </g>

        {/* Ventanas y líneas neón en los edificios */}
        <g opacity="0.65">
          <rect x="55" y="370" width="4" height="190" fill="#00F0FF" />
          <rect x="195" y="295" width="4" height="230" fill="#00F0FF" />
          <rect x="260" y="320" width="18" height="4" fill="#00F0FF" />
          <rect x="260" y="340" width="18" height="4" fill="#00F0FF" />
          <rect x="465" y="330" width="3" height="180" fill="#00F0FF" />
          <rect x="1125" y="335" width="3" height="180" fill="#FF1E42" />
          <rect x="1340" y="285" width="18" height="4" fill="#FF1E42" />
          <rect x="1340" y="305" width="18" height="4" fill="#FF1E42" />
          <rect x="1405" y="285" width="4" height="240" fill="#FF1E42" />
          <rect x="1510" y="360" width="4" height="190" fill="#FF1E42" />
        </g>

        {/* Horizonte y suelo cyber-arena */}
        <rect x="0" y="685" width="1600" height="215" fill="url(#floorGrid)" />
        <line x1="0" y1="685" x2="800" y2="685" stroke="#00F0FF" strokeWidth="2.5" opacity="0.6" />
        <line x1="800" y1="685" x2="1600" y2="685" stroke="#FF1E42" strokeWidth="2.5" opacity="0.6" />
        <g stroke="#1E293B" strokeWidth="1.5" opacity="0.6">
          <line x1="800" y1="685" x2="800" y2="900" />
          <line x1="650" y1="685" x2="430" y2="900" />
          <line x1="500" y1="685" x2="120" y2="900" />
          <line x1="950" y1="685" x2="1170" y2="900" />
          <line x1="1100" y1="685" x2="1480" y2="900" />
        </g>
      </svg>

      {/* ── Fila Superior: Arriba izq GameLogo + XELA PRESENTA | Arriba der COMBATE • DEMUESTRA • GANA ── */}
      <header className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <GameLogo size="xs" showText={false} />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300 sm:text-xs">
            XELA PRESENTA
          </span>
        </div>

        <span className="text-right font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-rose-400 sm:text-xs">
          COMBATE • DEMUESTRA • GANA
        </span>
      </header>

      {/* ── Centro: Logotipo principal grande DUELO EXTREMO con brillo neón ── */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center">
        <div
          className="rounded-3xl p-4 sm:p-6"
          style={{
            filter:
              "drop-shadow(0 0 24px rgba(0,240,255,0.28)) drop-shadow(0 0 28px rgba(255,30,66,0.25))",
          }}
        >
          <GameLogo
            size="xl"
            showTagline
            className="flex-col gap-4 sm:flex-row sm:gap-5"
          />
        </div>
      </div>

      {/* ── Abajo: Barra de progreso biselada 0% - 100% con porcentaje y una sola línea de consejo ── */}
      <footer className="relative z-10 mx-auto w-full max-w-xl space-y-2 pb-1">
        <div className="flex items-center justify-end font-mono text-xs font-bold tracking-wider text-cyan-300">
          <span>{progress}%</span>
        </div>

        <div
          className="relative h-3 w-full overflow-hidden border border-white/20 bg-[#0A0E17]/90 p-[2px]"
          style={{
            clipPath:
              "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)",
          }}
        >
          <div
            className="h-full transition-all duration-300 ease-out"
            style={{
              width: `${progress}%`,
              background:
                "linear-gradient(90deg, #00F0FF 0%, #38BDF8 45%, #FF1E42 100%)",
              boxShadow: "0 0 16px rgba(0, 240, 255, 0.7)",
              clipPath:
                "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)",
            }}
          />
        </div>

        <p
          key={tipIndex}
          className="truncate text-center font-mono text-[11px] text-zinc-300 sm:text-xs"
        >
          {TIPS[tipIndex]}
        </p>
      </footer>
    </div>
  );
}
