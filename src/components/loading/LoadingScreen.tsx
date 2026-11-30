"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { soundManager, AUDIO_ASSET_URLS } from "@/game/SoundManager";

/* ------------------------------------------------------------------ */
/*  Tips que rotan en la parte inferior                                 */
/* ------------------------------------------------------------------ */
const TIPS = [
  "Presiona J / Z para Golpe Ligero — rápido y seguro",
  "Presiona K / X para Golpe Fuerte — más daño, más lento",
  "Presiona L / C para el K.O. Especial — carga tu energía primero",
  "Bloquea con la tecla de defensa para reducir el daño recibido",
  "Juega offline: tu progreso se sincroniza al reconectarte",
  "Mantén tu racha diaria para ganar Coins extra",
  "El mejor de 3 rondas gana la partida — ¡no bajes la guardia!",
  "Equipa accesorios en la Tienda para personalizar tu luchador",
  "Desafía a la IA en dificultad Difícil para maximizar tus puntos",
  "Crea una sala de 6 caracteres para combatir con tus amigos",
];

/* ------------------------------------------------------------------ */
/*  Sprites a precargar (beyond the 7 audio files)                     */
/* ------------------------------------------------------------------ */
const CHARACTER_IDS = [
  "guerrero",
  "ninja",
  "mago",
  "luchador",
  "samurai",
  "viking",
  "cyborg",
  "brawler",
];
const BG_IDS = ["ring", "city", "dojo", "mountain"];

function buildSpriteUrls(): string[] {
  const urls: string[] = [];
  CHARACTER_IDS.forEach((id) => urls.push(`/characters/${id}.svg`));
  BG_IDS.forEach((id) => urls.push(`/backgrounds/${id}.svg`));
  return urls;
}

/* ------------------------------------------------------------------ */
/*  Props                                                               */
/* ------------------------------------------------------------------ */
interface LoadingScreenProps {
  onReady: () => void;
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */
export function LoadingScreen({ onReady }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0); // 0–100
  const [tipIndex, setTipIndex] = useState(0);
  const [statusText, setStatusText] = useState("Iniciando…");
  const doneRef = useRef(false);

  /* ---- Rotating tips ---- */
  useEffect(() => {
    const id = setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  /* ---- Main loading sequence ---- */
  const runLoad = useCallback(async () => {
    if (doneRef.current) return;

    // Phase 1: Audio (0 → 70%)
    setStatusText("Cargando audio…");
    const audioCount = AUDIO_ASSET_URLS.length; // 7 files
    let audioLoaded = 0;

    await soundManager.preloadAll((loaded: number) => {
      audioLoaded = loaded;
      const pct = Math.round((audioLoaded / audioCount) * 70);
      setProgress(pct);
    });

    // Phase 2: Sprites (70 → 95%)
    setStatusText("Cargando personajes…");
    const spriteUrls = buildSpriteUrls();
    let spriteLoaded = 0;

    await Promise.allSettled(
      spriteUrls.map(
        (url) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = img.onerror = () => {
              spriteLoaded++;
              const pct =
                70 + Math.round((spriteLoaded / spriteUrls.length) * 25);
              setProgress(pct);
              resolve();
            };
            img.src = url;
          })
      )
    );

    // Phase 3: Finalize (95 → 100%)
    setStatusText("¡Todo listo!");
    setProgress(100);

    if (doneRef.current) return;
    doneRef.current = true;

    // Brief pause so player sees 100%, then start intro music
    await new Promise((r) => setTimeout(r, 600));
    soundManager.playIntroThenLobby();
    await new Promise((r) => setTimeout(r, 400));
    onReady();
  }, [onReady]);

  useEffect(() => {
    runLoad();
  }, [runLoad]);

  const tip = TIPS[tipIndex];

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden"
      style={{ background: "#050507" }}
    >
      {/* ── Neon grid background ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0,240,255,0.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,240,255,0.045) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />

      {/* ── Radial glow centre ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 50%, rgba(0,240,255,0.07) 0%, transparent 70%)",
        }}
      />

      {/* ── Scanline flicker ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 animate-[scanlines_8s_linear_infinite]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,0.18) 2px,rgba(0,0,0,0.18) 4px)",
        }}
      />

      {/* ── Top labels ── */}
      <div className="absolute left-0 right-0 top-0 flex items-start justify-between px-6 pt-5 sm:px-10 sm:pt-7">
        <span
          className="font-mono text-[10px] font-bold uppercase tracking-[0.35em] sm:text-xs"
          style={{ color: "#00F0FF", textShadow: "0 0 10px #00F0FF88" }}
        >
          XELA PRESENTA
        </span>
        <span
          className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] sm:text-xs"
          style={{ color: "#DC143C", textShadow: "0 0 10px #DC143C88" }}
        >
          COMBATE · DEMUESTRA · GANA
        </span>
      </div>

      {/* ── Main content ── */}
      <div className="relative flex flex-col items-center gap-3 px-6 text-center">
        {/* Title */}
        <h1
          className="select-none font-mono text-5xl font-black uppercase tracking-[0.18em] sm:text-7xl lg:text-8xl"
          style={{
            color: "#00F0FF",
            textShadow:
              "0 0 20px #00F0FF, 0 0 60px #00F0FFaa, 0 0 120px #00F0FF55",
            animation: "titlePulse 3s ease-in-out infinite",
          }}
        >
          DUELO
        </h1>
        <h1
          className="select-none font-mono text-5xl font-black uppercase tracking-[0.18em] sm:text-7xl lg:text-8xl"
          style={{
            color: "#DC143C",
            textShadow:
              "0 0 20px #DC143C, 0 0 60px #DC143Caa, 0 0 120px #DC143C55",
            animation: "titlePulse 3s ease-in-out infinite 1.5s",
          }}
        >
          EXTREMO
        </h1>

        {/* Subtitle */}
        <p
          className="mt-1 font-mono text-xs font-semibold uppercase tracking-[0.4em] sm:text-sm"
          style={{ color: "#DC143Ccc" }}
        >
          Made by Xela
        </p>

        {/* Divider */}
        <div
          className="my-4 h-px w-48 sm:w-64"
          style={{
            background:
              "linear-gradient(90deg, transparent, #00F0FF, transparent)",
          }}
        />

        {/* Progress bar */}
        <div className="w-72 sm:w-96">
          <div
            className="relative h-1.5 w-full overflow-hidden rounded-full"
            style={{ background: "rgba(0,240,255,0.12)" }}
          >
            <div
              className="absolute left-0 top-0 h-full rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${progress}%`,
                background: "linear-gradient(90deg, #00F0FF, #DC143C)",
                boxShadow: "0 0 12px #00F0FF88",
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] sm:text-xs">
            <span style={{ color: "#00F0FFaa" }}>{statusText}</span>
            <span
              style={{
                color: "#00F0FF",
                textShadow: "0 0 8px #00F0FF",
              }}
            >
              {progress}%
            </span>
          </div>
        </div>
      </div>

      {/* ── Rotating tip ── */}
      <div className="absolute bottom-10 left-0 right-0 flex flex-col items-center gap-2 px-6 sm:bottom-14">
        <span
          className="font-mono text-[9px] uppercase tracking-[0.3em] sm:text-[11px]"
          style={{ color: "#DC143C99" }}
        >
          CONSEJO
        </span>
        <p
          key={tipIndex}
          className="max-w-sm text-center font-mono text-[11px] leading-relaxed sm:max-w-md sm:text-xs"
          style={{
            color: "#a0b0c0",
            animation: "fadeIn 0.5s ease",
          }}
        >
          {tip}
        </p>
      </div>

      {/* ── Keyframes injected via style tag ── */}
      <style>{`
        @keyframes titlePulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.75; }
        }
        @keyframes scanlines {
          0%   { background-position: 0 0; }
          100% { background-position: 0 60px; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
