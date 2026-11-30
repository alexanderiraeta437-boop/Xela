"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Trophy,
  Gift,
  Clock,
  ChevronLeft,
  ChevronRight,
  PlusSquare,
  LogIn,
  Lock,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import type { AIDifficulty } from "@/types";
import {
  CHARACTERS,
  getCharacterById,
  isCharacterUnlocked,
} from "@/constants/characters";
import {
  claimDailyStreakReward,
  getDailyStreakStatus,
} from "@/lib/firestore";
import { soundManager } from "@/game/SoundManager";
import { useAuth } from "@/hooks/useAuth";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";

const DIFFICULTIES: {
  id: AIDifficulty;
  label: string;
  reward: number;
}[] = [
  { id: "easy", label: "Fácil", reward: 20 },
  { id: "medium", label: "Medio", reward: 35 },
  { id: "hard", label: "Difícil", reward: 50 },
];

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, profile, setProfile, selectedFighterId, setSelectedFighterId } =
    useAuth();
  const setMatchConfig = useGameStore((s) => s.setMatchConfig);

  const [difficulty, setDifficulty] = useState<AIDifficulty>("medium");
  const [aiOpponentId, setAiOpponentId] = useState<string>("nova");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimingStreak, setClaimingStreak] = useState(false);
  const [claimBannerMsg, setClaimBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const wins = profile?.wins ?? 0;
  const unlockedFighters = profile?.unlockedFighters ?? [];

  const selectedChar = getCharacterById(selectedFighterId);
  const resolvedOpponentId = useMemo(() => {
    if (aiOpponentId !== selectedFighterId) return aiOpponentId;
    return selectedFighterId === "kai" ? "nova" : "kai";
  }, [aiOpponentId, selectedFighterId]);
  const opponentChar = getCharacterById(resolvedOpponentId);

  const streakStatus = getDailyStreakStatus(profile, nowMs);
  const currentDiff =
    DIFFICULTIES.find((d) => d.id === difficulty) ?? DIFFICULTIES[1];

  const handleClaimDaily = async () => {
    if (!user || !streakStatus.canClaim || claimingStreak) return;
    setClaimingStreak(true);
    setClaimBannerMsg(null);
    try {
      const res = await claimDailyStreakReward(user.uid);
      setProfile(res.updatedProfile);
      setClaimBannerMsg(`+${res.rewardCoins} Coins (Día ${res.newStreak})`);
    } catch (err) {
      console.error("Error reclamando racha diaria:", err);
    } finally {
      setClaimingStreak(false);
    }
  };

  const handleStartAIFight = () => {
    soundManager.stopLobbyBgm();
    soundManager.unlock();
    soundManager.playBell();

    setMatchConfig({
      mode: "ai",
      difficulty,
      playerFighterId: selectedFighterId,
      opponentFighterId: opponentChar.id,
      opponentName: `IA ${opponentChar.name} (${currentDiff.label})`,
    });

    router.push(
      `/fight?mode=ai&difficulty=${difficulty}&p1=${selectedFighterId}&p2=${opponentChar.id}`
    );
  };

  const handleCycleOpponent = (delta: 1 | -1) => {
    const candidates = CHARACTERS.filter((c) => c.id !== selectedFighterId);
    const idx = candidates.findIndex((c) => c.id === opponentChar.id);
    const nextIdx =
      (idx + delta + candidates.length) % candidates.length;
    const next = candidates[nextIdx] ?? candidates[0];
    if (next) setAiOpponentId(next.id);
  };

  return (
    <div className="h-full grid grid-cols-12 grid-rows-6 gap-2 lg:gap-4 p-2 lg:p-4">
      {/* 2. TARJETA HERO "COMBATE RÁPIDO" */}
      <section className="col-span-8 row-span-4 relative flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#0c1222] via-[#090d18] to-[#120b1f] p-2.5 lg:p-6 shadow-[0_0_32px_rgba(34,211,238,0.08)]">
        {/* Resplandores ambientales */}
        <div
          className="pointer-events-none absolute -left-12 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: selectedChar.themeColor }}
        />
        <div
          className="pointer-events-none absolute -right-12 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: opponentChar.themeColor }}
        />

        {/* Cabecera en flujo normal */}
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-xs sm:text-sm lg:text-xl font-black uppercase tracking-wide text-white truncate">
              COMBATE RÁPIDO
            </h2>
            <span className="hidden sm:inline-flex shrink-0 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2 py-0.5 text-[9px] lg:text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              MODO RECOMENDADO
            </span>
          </div>

          {/* Selector de dificultad */}
          <div className="flex shrink-0 items-center gap-0.5 lg:gap-1 rounded-lg border border-white/10 bg-black/50 p-0.5">
            {DIFFICULTIES.map((diff) => {
              const active = difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => setDifficulty(diff.id)}
                  className={cn(
                    "rounded-md px-2 py-0.5 lg:px-3 lg:py-1 text-[10px] lg:text-xs font-bold transition-all",
                    active
                      ? "bg-cyan-400 text-black shadow-[0_0_10px_rgba(34,211,238,0.4)]"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Centro: Escenario VS proporcional */}
        <div className="relative z-10 flex min-h-0 flex-1 items-center justify-around gap-2 py-1">
          {/* Izquierda: Luchador Activo */}
          <div className="flex flex-col items-center min-h-0">
            <div
              className="flex h-20 w-20 sm:h-28 sm:w-28 lg:h-48 lg:w-48 max-h-full aspect-square items-center justify-center rounded-2xl border bg-black/50 p-1.5 lg:p-3"
              style={{
                borderColor: `${selectedChar.themeColor}88`,
                boxShadow: `0 0 24px ${selectedChar.themeColor}30`,
              }}
            >
              <img
                src={`/characters/${selectedChar.id}.svg`}
                alt={selectedChar.name}
                className="h-full w-full object-contain"
              />
            </div>
            <span
              className="mt-1 text-[11px] sm:text-xs lg:text-base font-extrabold uppercase tracking-wider"
              style={{ color: selectedChar.themeColor }}
            >
              {selectedChar.name}
            </span>
          </div>

          {/* Centro: Emblema VS + Recompensa */}
          <div className="flex flex-col items-center shrink-0">
            <span className="font-display text-2xl sm:text-3xl lg:text-5xl font-black italic tracking-tighter text-cyan-300 drop-shadow-[0_0_16px_rgba(34,211,238,0.85)]">
              VS
            </span>
            <span className="mt-0.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[9px] lg:text-xs font-bold uppercase tracking-wider text-amber-300">
              +{currentDiff.reward} COINS
            </span>
          </div>

          {/* Derecha: Rival + Flechas < > */}
          <div className="flex flex-col items-center min-h-0">
            <div className="flex items-center gap-1 lg:gap-2">
              <button
                type="button"
                onClick={() => handleCycleOpponent(-1)}
                title="Rival anterior"
                aria-label="Rival anterior"
                className="flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 transition-colors hover:border-cyan-400/50 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                className="flex h-20 w-20 sm:h-28 sm:w-28 lg:h-48 lg:w-48 max-h-full aspect-square items-center justify-center rounded-2xl border bg-black/50 p-1.5 lg:p-3"
                style={{
                  borderColor: `${opponentChar.themeColor}88`,
                  boxShadow: `0 0 24px ${opponentChar.themeColor}30`,
                }}
              >
                <img
                  src={`/characters/${opponentChar.id}.svg`}
                  alt={opponentChar.name}
                  className="h-full w-full -scale-x-100 object-contain"
                />
              </div>

              <button
                type="button"
                onClick={() => handleCycleOpponent(1)}
                title="Siguiente rival"
                aria-label="Siguiente rival"
                className="flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 transition-colors hover:border-cyan-400/50 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <span
              className="mt-1 text-[11px] sm:text-xs lg:text-base font-extrabold uppercase tracking-wider"
              style={{ color: opponentChar.themeColor }}
            >
              {opponentChar.name}
            </span>
          </div>
        </div>

        {/* Pie de tarjeta en flujo normal */}
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 pt-1">
          {/* Izquierda: Mini-selector horizontal de luchadores desbloqueados */}
          <div className="flex min-w-0 items-center gap-1 lg:gap-1.5 overflow-x-auto py-0.5">
            {CHARACTERS.map((char) => {
              const unlocked = isCharacterUnlocked(
                char,
                wins,
                unlockedFighters
              );
              const active = selectedFighterId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedFighterId(char.id)}
                  title={
                    unlocked ? char.name : `${char.name} (Bloqueado)`
                  }
                  className={cn(
                    "relative flex h-8 w-8 lg:h-10 lg:w-10 shrink-0 items-center justify-center rounded-lg border p-1 transition-all",
                    active
                      ? "border-cyan-400 bg-cyan-400/20 shadow-[0_0_10px_rgba(34,211,238,0.35)]"
                      : "border-white/10 bg-black/50 hover:border-white/30",
                    !unlocked && "cursor-not-allowed opacity-35"
                  )}
                >
                  <img
                    src={`/characters/${char.id}.svg`}
                    alt={char.name}
                    className="h-full w-full object-contain"
                  />
                  {!unlocked && (
                    <Lock className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 text-zinc-300" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Derecha: Botón principal JUGAR 1 VS 1 */}
          <button
            type="button"
            onClick={handleStartAIFight}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2 lg:px-8 lg:py-3.5 font-display text-xs lg:text-base font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.02] hover:from-cyan-300 hover:to-sky-300 active:scale-[0.98]"
          >
            JUGAR 1 VS 1
            <ChevronRight className="h-4 w-4 lg:h-5 lg:w-5 stroke-[3]" />
          </button>
        </div>
      </section>

      {/* 3. COLUMNA DERECHA */}
      <div className="col-span-4 row-span-4 flex flex-col gap-2 lg:gap-4 min-h-0">
        {/* Tarjeta Superior: Recompensa Diaria */}
        <section className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#191307] via-[#120e09] to-[#0b0b12] p-2.5 lg:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 lg:h-11 lg:w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                <Gift className="h-4 w-4 lg:h-6 lg:w-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs lg:text-base font-extrabold uppercase tracking-wide text-white truncate">
                  Recompensa Diaria
                </h3>
                <p className="text-[10px] lg:text-xs text-amber-200/80">
                  Racha: {streakStatus.currentDisplayStreak} días 🔥
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-lg border border-amber-400/30 bg-black/40 px-2 py-0.5 font-mono text-[10px] lg:text-xs font-bold text-amber-300">
              +{streakStatus.projectedRewardCoins} 🪙
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0 text-[10px] lg:text-xs text-zinc-400">
              {claimBannerMsg ? (
                <span className="font-semibold text-emerald-400 truncate block">
                  {claimBannerMsg}
                </span>
              ) : streakStatus.canClaim ? (
                <span className="text-amber-200 font-medium">
                  ¡Lista para reclamar!
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-xs lg:text-sm font-bold text-zinc-200">
                  <Clock className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-amber-400" />
                  {formatCountdown(streakStatus.msUntilNextClaim)}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!streakStatus.canClaim || claimingStreak}
              onClick={handleClaimDaily}
              className={cn(
                "shrink-0 rounded-xl px-3 py-1.5 lg:px-5 lg:py-2.5 font-display text-[11px] lg:text-sm font-black uppercase tracking-wider transition-all",
                streakStatus.canClaim
                  ? "bg-gradient-to-r from-amber-400 to-yellow-300 text-black shadow-[0_0_18px_rgba(251,191,36,0.4)] hover:brightness-105"
                  : "cursor-not-allowed border border-white/10 bg-zinc-900 text-zinc-500"
              )}
            >
              {claimingStreak
                ? "..."
                : streakStatus.canClaim
                  ? "Reclamar"
                  : "Reclamado"}
            </button>
          </div>
        </section>

        {/* Tarjeta Inferior: Tienda */}
        <section className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-purple-400/35 bg-gradient-to-br from-[#160b24] via-[#100a1a] to-[#0a0a12] p-2.5 lg:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 lg:h-11 lg:w-11 shrink-0 items-center justify-center rounded-xl border border-purple-400/40 bg-purple-500/20 text-purple-300 shadow-[0_0_14px_rgba(168,85,247,0.25)]">
                <ShoppingBag className="h-4 w-4 lg:h-6 lg:w-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs lg:text-base font-extrabold uppercase tracking-wide text-white truncate">
                  Tienda
                </h3>
                <p className="text-[10px] lg:text-xs text-purple-200/75 truncate">
                  Cofres, artefactos y luchadores
                </p>
              </div>
            </div>
            <Sparkles className="h-4 w-4 shrink-0 text-purple-300" />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="truncate text-[10px] lg:text-xs text-zinc-400">
              Mejora tus stats en combate
            </span>
            <Link
              href="/shop"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 px-3 py-1.5 lg:px-5 lg:py-2.5 font-display text-[11px] lg:text-sm font-black uppercase tracking-wider text-white shadow-[0_0_16px_rgba(168,85,247,0.35)] transition-transform hover:scale-[1.02]"
            >
              Entrar →
            </Link>
          </div>
        </section>
      </div>

      {/* 4. FILA INFERIOR: 3 Tarjetas Horizontales */}
      <div className="col-span-12 row-span-2 grid grid-cols-3 gap-2 lg:gap-4 min-h-0">
        {/* Crear Sala */}
        <Link
          href="/create-room"
          className="flex items-center justify-between gap-2 rounded-2xl border border-blue-500/35 bg-[#0a1020] px-3 py-2 lg:px-6 lg:py-4 transition-all hover:border-blue-400/60"
        >
          <div className="min-w-0">
            <p className="font-display text-xs lg:text-base font-bold text-white truncate">
              Crear Sala
            </p>
            <p className="text-[10px] lg:text-xs text-zinc-400 truncate">
              Duelo 1 vs 1 con amigos
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-500 px-2.5 py-1.5 lg:px-4 lg:py-2 text-[11px] lg:text-sm font-bold text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]">
            <PlusSquare className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
            <span className="hidden sm:inline">Crear</span>
          </span>
        </Link>

        {/* Unirse */}
        <Link
          href="/join-room"
          className="flex items-center justify-between gap-2 rounded-2xl border border-purple-500/35 bg-[#120b1f] px-3 py-2 lg:px-6 lg:py-4 transition-all hover:border-purple-400/60"
        >
          <div className="min-w-0">
            <p className="font-display text-xs lg:text-base font-bold text-white truncate">
              Unirse
            </p>
            <p className="text-[10px] lg:text-xs text-zinc-400 truncate">
              Código de sala privada
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-purple-500 px-2.5 py-1.5 lg:px-4 lg:py-2 text-[11px] lg:text-sm font-bold text-white shadow-[0_0_12px_rgba(168,85,247,0.4)]">
            <LogIn className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
            <span className="hidden sm:inline">Entrar</span>
          </span>
        </Link>

        {/* Ranking Global */}
        <Link
          href="/ranking"
          className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-[#171208] px-3 py-2 lg:px-6 lg:py-4 transition-all hover:border-amber-300/60"
        >
          <div className="min-w-0">
            <p className="font-display text-xs lg:text-base font-bold text-white truncate">
              Ranking Global
            </p>
            <p className="text-[10px] lg:text-xs text-zinc-400 truncate">
              Top jugadores Xela
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-2.5 py-1.5 lg:px-4 lg:py-2 text-[11px] lg:text-sm font-bold text-black shadow-[0_0_12px_rgba(251,191,36,0.4)]">
            <Trophy className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
            <span className="hidden sm:inline">Ver Top</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
