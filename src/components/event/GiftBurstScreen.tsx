"use client";

import React, { useEffect, useState } from "react";
import {
  Coins,
  Gift,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  Lock,
  CheckCircle2,
  Smile,
} from "lucide-react";
import type { WinterBoxRewardResult } from "@/lib/winterRunnerRewards";
import { soundManager } from "@/game/SoundManager";
import { cn } from "@/lib/utils";

interface GiftBurstScreenProps {
  pendingGiftsCount: number;
  unlockCost: number;
  unlockStepNumber: number;
  userCoins: number;
  runSummary: {
    distance: number;
    obstaclesCleared: number;
    rankPointsEarned: number;
  } | null;
  onUnlockGifts: () => Promise<WinterBoxRewardResult[]>;
  onPlayAgain: () => void;
  onExit: () => void;
}

const TAPS_TO_BURST = 5;

const BURST_PARTICLES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2;
  const dist = 78 + (i % 3) * 42;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    color:
      i % 3 === 0 ? "#FACC15" : i % 3 === 1 ? "#38BDF8" : "#F43F5E",
    size: 9 + (i % 4) * 3,
  };
});

export function GiftBurstScreen({
  pendingGiftsCount,
  unlockCost,
  unlockStepNumber,
  userCoins,
  runSummary,
  onUnlockGifts,
  onPlayAgain,
  onExit,
}: GiftBurstScreenProps) {
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [rewards, setRewards] = useState<WinterBoxRewardResult[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [taps, setTaps] = useState(0);
  const [bouncing, setBouncing] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [floatTick, setFloatTick] = useState(0);

  const hasEnoughCoins = userCoins >= unlockCost;
  const currentReward = rewards ? rewards[currentIndex] : null;

  useEffect(() => {
    soundManager.unlock();
    soundManager.enterGiftClaimAudio();
    return () => {
      soundManager.exitGiftClaimAudio();
    };
  }, []);

  useEffect(() => {
    if (!rewards || showSummary || exploded) return;
    const interval = setInterval(() => {
      setFloatTick((prev) => (prev + 1) % 360);
    }, 45);
    return () => clearInterval(interval);
  }, [rewards, showSummary, exploded]);

  useEffect(() => {
    if (!bouncing) return;
    const t = setTimeout(() => setBouncing(false), 165);
    return () => clearTimeout(t);
  }, [bouncing]);

  const handleUnlockClick = async () => {
    if (unlocking || !hasEnoughCoins) return;
    soundManager.unlock();
    soundManager.playGiftTap();
    setUnlocking(true);
    setUnlockError(null);
    try {
      const rolled = await onUnlockGifts();
      setRewards(rolled);
      setCurrentIndex(0);
      setTaps(0);
      setExploded(false);
      setShowSummary(false);
    } catch (err) {
      setUnlockError(
        err instanceof Error
          ? err.message
          : "No se pudieron desbloquear los regalos."
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleGiftTap = () => {
    if (!rewards || exploded) return;
    soundManager.unlock();
    const nextTaps = taps + 1;
    setTaps(nextTaps);
    setBouncing(true);
    if (nextTaps >= TAPS_TO_BURST) {
      soundManager.playGiftBurst();
      setExploded(true);
    } else {
      soundManager.playGiftTap();
    }
  };

  const handleNextGift = () => {
    if (!rewards) return;
    soundManager.unlock();
    soundManager.playGiftTap();
    if (currentIndex + 1 < rewards.length) {
      setCurrentIndex((i) => i + 1);
      setTaps(0);
      setExploded(false);
      setBouncing(false);
    } else {
      setShowSummary(true);
    }
  };

  const handleExitClick = () => {
    soundManager.exitGiftClaimAudio();
    onExit();
  };

  const handlePlayAgainClick = () => {
    soundManager.exitGiftClaimAudio();
    onPlayAgain();
  };

  const totalCoinsWon =
    rewards?.reduce((sum, r) => sum + r.coinsAwarded, 0) ?? 0;
  const unlockedIconsCount =
    rewards?.filter((r) => r.unlockedAvatarId).length ?? 0;
  const unlockedSkinsCount =
    rewards?.filter((r) => r.unlockedSkinId).length ?? 0;

  const rad = (floatTick * Math.PI) / 180;
  const idleOffsetY = Math.sin(rad * 2.2) * 10;
  const idleTiltDeg = Math.cos(rad * 1.4) * 3.5;
  const tapJumpY = bouncing ? -22 : -taps * 3;
  const tapTiltDeg = bouncing
    ? taps % 2 === 0
      ? -11
      : 11
    : taps === 0
      ? idleTiltDeg
      : taps % 2 === 0
        ? -5
        : 5;
  const tapScale = (bouncing ? 1.13 : 1) + taps * 0.032;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[95] flex h-[100dvh] w-[100vw] flex-col justify-between overflow-y-auto bg-[radial-gradient(circle_at_top,#0E294B_0%,#060B17_55%,#03050C_100%)] p-2.5 sm:p-5 text-white select-none"
    >
      {/* Barra superior */}
      <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/50 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          {runSummary && (
            <>
              <span className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-mono text-xs font-bold text-cyan-200">
                {runSummary.distance}m
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />+{runSummary.rankPointsEarned} Rank
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-400/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            {userCoins.toLocaleString("es-MX")} Coins
          </span>
        </div>

        <button
          type="button"
          onClick={handleExitClick}
          aria-label="Cerrar apertura de regalos"
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-1.5 font-display text-xs font-bold uppercase text-zinc-200 hover:bg-zinc-800 hover:text-white"
        >
          <X className="h-4 w-4" />
          Salir
        </button>
      </div>

      {/* Escenario central */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-2 text-center">
        {/* FASE 1: DESBLOQUEO CON COSTO PROGRESIVO */}
        {!rewards && (
          <div className="flex w-full flex-col items-center space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-4 py-1 text-xs font-black uppercase tracking-wider text-amber-300">
              <Gift className="h-4 w-4" />
              {pendingGiftsCount}{" "}
              {pendingGiftsCount === 1
                ? "Regalo Pendiente"
                : "Regalos Pendientes"}
            </div>

            <div className="relative flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center">
              <div className="absolute inset-2 rounded-full bg-rose-500/25 blur-2xl" />
              <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 flex-col items-center justify-center rounded-3xl border-4 border-amber-300 bg-gradient-to-br from-rose-600 via-red-600 to-rose-800 shadow-[0_0_45px_rgba(244,63,94,0.45)]">
                <div className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 bg-amber-300/95" />
                <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 bg-amber-300/95" />
                <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-200 bg-black/70 text-amber-300 shadow-lg">
                  <Lock className="h-6 w-6" />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-3xl font-black uppercase tracking-wide text-white">
                DESBLOQUEA TUS REGALOS
              </h2>
              <p className="mx-auto max-w-md text-xs sm:text-sm text-zinc-300">
                Desbloqueo #{unlockStepNumber} del día. Cada regalo puede darte{" "}
                <strong className="text-amber-300">100 a 500 Coins</strong>,{" "}
                <strong className="text-emerald-300">Skins navideñas exclusivas</strong>,{" "}
                <strong className="text-cyan-300">Iconos de perfil</strong>{" "}
                (repetidos se convierten en monedas) o{" "}
                <strong className="text-rose-300">1 Coin</strong>.
              </p>
            </div>

            <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-black/55 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Costo de desbloqueo #{unlockStepNumber}:</span>
                <span className="font-mono text-base font-black text-amber-300">
                  {unlockCost.toLocaleString("es-MX")} Coins
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Tu saldo actual:</span>
                <span
                  className={cn(
                    "font-mono font-bold",
                    hasEnoughCoins ? "text-emerald-300" : "text-rose-400"
                  )}
                >
                  {userCoins.toLocaleString("es-MX")} Coins
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Siguiente desbloqueo:{" "}
                {(unlockCost + 500).toLocaleString("es-MX")} Coins (+500 cada intento).
              </p>
            </div>

            {unlockError && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200">
                {unlockError}
              </p>
            )}

            {hasEnoughCoins ? (
              <button
                type="button"
                disabled={unlocking}
                onClick={handleUnlockClick}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-7 py-3.5 font-display text-sm sm:text-base font-black uppercase tracking-wider text-black shadow-[0_0_30px_rgba(251,191,36,0.45)] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
              >
                <Sparkles className="h-5 w-5" />
                {unlocking
                  ? "DESBLOQUEANDO..."
                  : `DESBLOQUEAR (${unlockCost.toLocaleString("es-MX")} Coins)`}
              </button>
            ) : (
              <div className="space-y-3">
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200">
                  Saldo insuficiente: te faltan{" "}
                  {(unlockCost - userCoins).toLocaleString("es-MX")} Coins. Tus{" "}
                  {pendingGiftsCount} regalos quedan guardados como pendientes.
                </p>
                <button
                  type="button"
                  onClick={handleExitClick}
                  className="rounded-xl border border-white/20 bg-zinc-900 px-6 py-2.5 font-display text-xs font-black uppercase text-white hover:bg-zinc-800"
                >
                  Guardar Pendientes y Volver
                </button>
              </div>
            )}
          </div>
        )}

        {/* FASE 2: APERTURA INTERACTIVA "TOCA EL REGALO" (ESTILO STARR DROP FLOTANTE) */}
        {rewards && !showSummary && currentReward && (
          <div className="flex w-full flex-col items-center space-y-3">
            <div className="flex items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-4 py-1 text-xs font-black uppercase tracking-wider text-cyan-200">
              <Gift className="h-4 w-4" />
              Regalo {currentIndex + 1} de {rewards.length}
            </div>

            {!exploded ? (
              <>
                <p className="animate-pulse font-display text-2xl sm:text-4xl font-black uppercase tracking-wider text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.6)]">
                  ¡TOCA EL REGALO!
                </p>

                <div className="relative flex h-64 w-64 sm:h-72 sm:w-72 flex-col items-center justify-center">
                  <div
                    className="pointer-events-none absolute bottom-2 h-5 rounded-full bg-black/55 blur-md transition-all"
                    style={{
                      width: `${Math.max(70, 128 - Math.abs(idleOffsetY + tapJumpY) * 1.4)}px`,
                      opacity: Math.max(0.25, 0.65 - Math.abs(idleOffsetY + tapJumpY) * 0.01),
                    }}
                  />

                  <button
                    type="button"
                    onClick={handleGiftTap}
                    className="group relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center rounded-full focus:outline-none touch-manipulation"
                    style={{
                      transform: `translateY(${idleOffsetY + tapJumpY}px) rotate(${tapTiltDeg}deg) scale(${tapScale})`,
                      transition: bouncing
                        ? "transform 120ms cubic-bezier(0.22, 1.4, 0.36, 1)"
                        : "transform 65ms linear",
                    }}
                  >
                    <div
                      className="absolute inset-1 rounded-full blur-2xl transition-opacity"
                      style={{
                        background:
                          "radial-gradient(circle, rgba(250,204,21,0.6) 0%, rgba(244,63,94,0.38) 58%, transparent 82%)",
                        opacity: 0.5 + taps * 0.11,
                      }}
                    />

                    <div className="relative h-48 w-48 sm:h-56 sm:w-56 rounded-3xl border-4 border-amber-300 bg-gradient-to-br from-rose-500 via-red-600 to-rose-800 shadow-[0_0_55px_rgba(244,63,94,0.6)] overflow-hidden">
                      <div
                        className="absolute -inset-x-1 top-0 h-12 border-b-4 border-amber-200 bg-gradient-to-b from-rose-400 to-red-600 transition-transform"
                        style={{
                          transform: `translateY(${-taps * 3}px) rotate(${taps % 2 === 0 ? taps * 1.1 : -taps * 1.1}deg)`,
                        }}
                      />
                      <div className="absolute inset-y-0 left-1/2 w-7 -translate-x-1/2 bg-amber-300" />
                      <div className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 bg-amber-300" />

                      <div className="absolute left-1/2 top-2 -translate-x-1/2 flex gap-1">
                        <span className="h-6 w-8 rounded-full border-2 border-amber-100 bg-amber-300 -rotate-12" />
                        <span className="h-6 w-8 rounded-full border-2 border-amber-100 bg-amber-300 rotate-12" />
                      </div>

                      {taps > 0 && (
                        <svg
                          viewBox="0 0 100 100"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          {taps >= 1 && (
                            <path
                              d="M50 18 L44 36 L55 48"
                              fill="none"
                              stroke="#FEF08A"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                          )}
                          {taps >= 2 && (
                            <path
                              d="M55 48 L40 64 L48 84 M20 42 L38 52"
                              fill="none"
                              stroke="#FEF08A"
                              strokeWidth="3.4"
                              strokeLinecap="round"
                            />
                          )}
                          {taps >= 3 && (
                            <path
                              d="M78 34 L60 50 L72 72 M44 36 L66 24"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="3.8"
                              strokeLinecap="round"
                            />
                          )}
                          {taps >= 4 && (
                            <path
                              d="M16 74 L40 64 M84 62 L60 50 M30 16 L44 36"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="4.2"
                              strokeLinecap="round"
                            />
                          )}
                        </svg>
                      )}
                    </div>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-2">
                    {Array.from({ length: TAPS_TO_BURST }).map((_, idx) => (
                      <span
                        key={idx}
                        className={cn(
                          "h-3 w-8 rounded-full border transition-all",
                          idx < taps
                            ? "border-amber-200 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]"
                            : "border-white/20 bg-white/10"
                        )}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Toques: {taps} / {TAPS_TO_BURST}
                  </p>
                </div>
              </>
            ) : (
              <div className="relative flex w-full max-w-md flex-col items-center space-y-5 rounded-3xl border border-amber-400/50 bg-black/65 p-6 sm:p-8 shadow-[0_0_50px_rgba(251,191,36,0.28)]">
                <div className="pointer-events-none absolute left-1/2 top-20 h-0 w-0">
                  {BURST_PARTICLES.map((p) => (
                    <span
                      key={p.id}
                      className="absolute rounded-full opacity-90 animate-ping"
                      style={{
                        width: p.size,
                        height: p.size,
                        backgroundColor: p.color,
                        transform: `translate(${p.tx}px, ${p.ty}px)`,
                        animationDuration: "950ms",
                        animationIterationCount: 1,
                      }}
                    />
                  ))}
                </div>

                {currentReward.isTroll ? (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-rose-400 bg-rose-500/20 text-rose-300">
                    <Smile className="h-10 w-10" />
                  </div>
                ) : currentReward.avatarSrc ? (
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-cyan-300 bg-cyan-500/15 p-2 shadow-[0_0_24px_rgba(34,211,238,0.4)]">
                    <img
                      src={currentReward.avatarSrc}
                      alt={currentReward.avatarName ?? "Icono"}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : currentReward.skinName ? (
                  <div
                    className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 bg-emerald-500/15 p-2"
                    style={{
                      borderColor: currentReward.skinAccentColor ?? "#34D399",
                      boxShadow: `0 0 24px ${currentReward.skinAccentColor ?? "#34D399"}66`,
                    }}
                  >
                    <Sparkles className="h-10 w-10 text-emerald-300" />
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-400/20 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)]">
                    <Coins className="h-10 w-10" />
                  </div>
                )}

                <div className="space-y-1">
                  <span
                    className={cn(
                      "inline-block rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-wider",
                      currentReward.isTroll
                        ? "bg-rose-500/25 text-rose-300"
                        : currentReward.unlockedSkinId
                          ? "bg-emerald-400/25 text-emerald-200"
                          : currentReward.unlockedAvatarId
                            ? "bg-cyan-400/25 text-cyan-200"
                            : "bg-amber-400/25 text-amber-300"
                    )}
                  >
                    {currentReward.isTroll
                      ? "¡Troleo Invernal!"
                      : currentReward.unlockedSkinId
                        ? "¡Nueva Skin Navideña!"
                        : currentReward.unlockedAvatarId
                          ? "¡Nuevo Icono!"
                          : currentReward.convertedDuplicate
                            ? "Repetido → Coins"
                            : "¡Premio Obtenido!"}
                  </span>

                  <h3 className="font-display text-3xl sm:text-4xl font-black text-white">
                    {currentReward.label}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-300">
                    {currentReward.detail}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNextGift}
                  className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 px-6 py-3.5 font-display text-sm font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(34,211,238,0.4)] hover:brightness-110 active:scale-95"
                >
                  {currentIndex + 1 < rewards.length
                    ? `SIGUIENTE REGALO (${currentIndex + 2}/${rewards.length}) →`
                    : "VER RESUMEN DE PREMIOS →"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* FASE 3: RESUMEN FINAL DE LA TANDA */}
        {rewards && showSummary && (
          <div className="w-full max-w-2xl space-y-5 rounded-3xl border border-cyan-400/35 bg-black/60 p-5 sm:p-7">
            <div className="flex flex-col items-center gap-2">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <h2 className="font-display text-2xl font-black uppercase text-white">
                ¡{rewards.length}{" "}
                {rewards.length === 1 ? "Regalo Abierto" : "Regalos Abiertos"}!
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300">
                Ganaste{" "}
                <strong className="text-amber-300">
                  +{totalCoinsWon.toLocaleString("es-MX")} Coins
                </strong>
                {unlockedSkinsCount > 0 && (
                  <>
                    {" "}
                    y{" "}
                    <strong className="text-emerald-300">
                      {unlockedSkinsCount}{" "}
                      {unlockedSkinsCount === 1
                        ? "skin navideña"
                        : "skins navideñas"}
                    </strong>
                  </>
                )}
                {unlockedIconsCount > 0 && (
                  <>
                    {" "}
                    y{" "}
                    <strong className="text-cyan-300">
                      {unlockedIconsCount}{" "}
                      {unlockedIconsCount === 1
                        ? "icono de perfil"
                        : "iconos de perfil"}
                    </strong>
                  </>
                )}
                .
              </p>
            </div>

            <div className="grid max-h-56 grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1">
              {rewards.map((rew, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border p-2.5 text-center",
                    rew.isTroll
                      ? "border-rose-400/35 bg-rose-500/10"
                      : rew.unlockedSkinId
                        ? "border-emerald-400/45 bg-emerald-500/10"
                        : rew.unlockedAvatarId
                          ? "border-cyan-400/40 bg-cyan-400/10"
                          : "border-amber-400/35 bg-amber-400/10"
                  )}
                >
                  {rew.avatarSrc && (
                    <img
                      src={rew.avatarSrc}
                      alt={rew.avatarName ?? "Icono"}
                      className="mb-1 h-8 w-8 object-contain"
                    />
                  )}
                  <p className="font-display text-xs font-black text-white">
                    {rew.label}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400 line-clamp-2">
                    {rew.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handlePlayAgainClick}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-6 py-3 font-display text-xs font-black uppercase text-black hover:bg-cyan-300"
              >
                <RotateCcw className="h-4 w-4" />
                Jugar de Nuevo
              </button>
              <button
                type="button"
                onClick={handleExitClick}
                className="rounded-xl border border-white/20 bg-zinc-900 px-6 py-3 font-display text-xs font-black uppercase text-zinc-200 hover:text-white"
              >
                Volver al Lobby
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-4xl shrink-0 text-center text-[11px] text-zinc-500">
        Carrera Invernal • Duelo Extremo
      </div>
    </div>
  );
}
