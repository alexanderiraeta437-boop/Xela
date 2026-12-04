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
  Swords,
  Snowflake,
} from "lucide-react";
import type { AIDifficulty, Fighter } from "@/types";
import {
  CHARACTERS,
  getCharacterById,
  isCharacterUnlocked,
} from "@/constants/characters";
import {
  claimDailyStreakReward,
  getDailyStreakStatus,
} from "@/lib/firestore";
import { getFighterUpgradeLevels } from "@/lib/upgrades";
import { getEquippedSkinForFighter } from "@/lib/skins";
import { isWinterEventActive } from "@/lib/winterEvent";
import {
  getWinterRunnerProgress,
  MAX_DAILY_WINTER_RUNS,
} from "@/lib/winterRunnerRewards";
import { FighterUpgradeModal } from "@/components/fighters/FighterUpgradeModal";
import { FighterPreview } from "@/components/fighters/FighterPreview";
import { WinterTreeWidget } from "@/components/event/WinterTreeWidget";
import { WinterRunnerModal } from "@/components/event/WinterRunnerModal";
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
  const [modalFighter, setModalFighter] = useState<Fighter | null>(null);
  const [runnerOpen, setRunnerOpen] = useState(false);

  const winterActive = isWinterEventActive();
  const runnerProgress = getWinterRunnerProgress(profile);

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
    <div className="flex h-full flex-col justify-between gap-2 overflow-hidden p-2 lg:gap-3 lg:p-4">
      <FighterUpgradeModal
        fighter={modalFighter}
        unlocked={
          modalFighter
            ? isCharacterUnlocked(modalFighter, wins, unlockedFighters)
            : false
        }
        isSelected={modalFighter?.id === selectedFighterId}
        uid={user?.uid}
        profile={profile}
        onClose={() => setModalFighter(null)}
        onSelectFighter={(id) => setSelectedFighterId(id)}
        onProfileUpdated={(updated) => setProfile(updated)}
      />

      <WinterRunnerModal
        open={runnerOpen}
        onClose={() => setRunnerOpen(false)}
        uid={user?.uid}
        profile={profile}
        initialFighterId={selectedFighterId}
        onProfileUpdated={(updated) => setProfile(updated)}
      />

      {/* SECCIÓN SUPERIOR: Carrusel Horizontal de Modos de Juego y Accesos (sin scroll vertical) */}
      <div className="flex min-h-0 flex-[3] overflow-x-auto snap-x snap-mandatory gap-4 pb-1">
        {winterActive && (
          <section className="relative flex min-w-[270px] sm:min-w-[300px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-cyan-300/50 bg-gradient-to-br from-[#0B2239] via-[#0B1426] to-[#120D29] p-3 lg:p-5 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-400/20 text-cyan-200">
                  <Snowflake className="h-5 w-5" />
                </div>
                <div>
                  <span className="rounded bg-rose-500/80 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                    EVENTO NAVIDEÑO
                  </span>
                  <h3 className="mt-0.5 font-display text-sm lg:text-base font-black uppercase text-white">
                    CARRERA INVERNAL
                  </h3>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] text-cyan-100/80">
                Esquiva árboles, rocas y casas nevadas para atrapar hasta 15 regalos y sumar puntos de Rank.
              </p>
              <p className="font-mono text-xs font-bold text-amber-300">
                Partidas con premio hoy: {runnerProgress.dailyRewardRuns}/{MAX_DAILY_WINTER_RUNS}
                {runnerProgress.pendingGifts > 0 && (
                  <span className="ml-2 text-cyan-300">
                    • {runnerProgress.pendingGifts} pendiente{runnerProgress.pendingGifts === 1 ? "" : "s"}
                  </span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setRunnerOpen(true)}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-sky-300 px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-black shadow-[0_0_16px_rgba(56,189,248,0.4)] hover:brightness-105"
            >
              ¡JUGAR EVENTO! →
            </button>
          </section>
        )}
        {/* Tarjeta 1: Combate Rápido 1 vs 1 */}
        <section className="relative flex min-w-[88%] sm:min-w-[560px] lg:min-w-[640px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#0c1222] via-[#090d18] to-[#120b1f] p-3 lg:p-5 shadow-[0_0_28px_rgba(34,211,238,0.08)]">
          <div
            className="pointer-events-none absolute -left-12 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
            style={{ backgroundColor: selectedChar.themeColor }}
          />
          <div
            className="pointer-events-none absolute -right-12 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
            style={{ backgroundColor: opponentChar.themeColor }}
          />

          <div className="relative z-10 flex shrink-0 items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Swords className="h-4 w-4 shrink-0 text-cyan-400" />
              <h2 className="font-display text-xs sm:text-sm lg:text-lg font-black uppercase tracking-wide text-white truncate">
                COMBATE RÁPIDO
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-black/50 p-0.5">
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

          <div className="relative z-10 flex min-h-0 flex-1 items-center justify-around gap-2 py-1">
            <div className="flex flex-col items-center min-h-0">
              <div
                className="flex h-20 w-20 sm:h-24 sm:w-24 lg:h-36 lg:w-36 aspect-square items-center justify-center rounded-2xl border bg-black/50 p-2"
                style={{
                  borderColor: `${getEquippedSkinForFighter(selectedChar.id, profile).accentColor}88`,
                  boxShadow: `0 0 20px ${getEquippedSkinForFighter(selectedChar.id, profile).auraColor}38`,
                }}
              >
                <FighterPreview
                  fighterId={selectedChar.id}
                  skin={getEquippedSkinForFighter(selectedChar.id, profile)}
                  alt={selectedChar.name}
                  animateIdle
                  className="h-full w-full"
                />
              </div>
              <span
                className="mt-1 text-[11px] lg:text-sm font-extrabold uppercase tracking-wider"
                style={{ color: selectedChar.themeColor }}
              >
                {selectedChar.name}
              </span>
            </div>

            <div className="flex flex-col items-center shrink-0">
              <span className="font-display text-2xl lg:text-4xl font-black italic tracking-tighter text-cyan-300 drop-shadow-[0_0_14px_rgba(34,211,238,0.85)]">
                VS
              </span>
              <span className="mt-0.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[9px] lg:text-xs font-bold uppercase tracking-wider text-amber-300">
                +{currentDiff.reward} COINS
              </span>
            </div>

            <div className="flex flex-col items-center min-h-0">
              <div className="flex items-center gap-1 lg:gap-2">
                <button
                  type="button"
                  onClick={() => handleCycleOpponent(-1)}
                  aria-label="Rival anterior"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div
                  className="flex h-20 w-20 sm:h-24 sm:w-24 lg:h-36 lg:w-36 aspect-square items-center justify-center rounded-2xl border bg-black/50 p-2"
                  style={{
                    borderColor: `${opponentChar.themeColor}88`,
                    boxShadow: `0 0 20px ${opponentChar.themeColor}30`,
                  }}
                >
                  <img
                    src={`/characters/${opponentChar.id}.svg`}
                    alt={opponentChar.name}
                    className="animate-fighter-idle h-full w-full -scale-x-100 object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleCycleOpponent(1)}
                  aria-label="Siguiente rival"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <span
                className="mt-1 text-[11px] lg:text-sm font-extrabold uppercase tracking-wider"
                style={{ color: opponentChar.themeColor }}
              >
                {opponentChar.name}
              </span>
            </div>
          </div>

          <div className="relative z-10 flex shrink-0 items-center justify-end">
            <button
              type="button"
              onClick={handleStartAIFight}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-2 lg:px-7 lg:py-2.5 font-display text-xs lg:text-sm font-black uppercase tracking-wider text-black shadow-[0_0_20px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              JUGAR 1 VS 1
              <ChevronRight className="h-4 w-4 stroke-[3]" />
            </button>
          </div>
        </section>

        {/* Tarjeta 2: Salas Online (Crear / Unirse) */}
        <section className="flex min-w-[260px] sm:min-w-[290px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-blue-500/35 bg-gradient-to-br from-[#0a1020] via-[#0b0d1a] to-[#120b1f] p-3 lg:p-5">
          <div>
            <h3 className="font-display text-sm lg:text-base font-black uppercase tracking-wide text-white">
              Salas Online 1v1
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Reta a tus amigos con código privado al mejor de 3 rondas.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Link
              href="/create-room"
              className="flex items-center justify-between rounded-xl bg-blue-500 px-4 py-2.5 text-xs lg:text-sm font-bold text-white shadow-[0_0_14px_rgba(59,130,246,0.4)] hover:bg-blue-400"
            >
              <span>Crear Sala</span>
              <PlusSquare className="h-4 w-4" />
            </Link>
            <Link
              href="/join-room"
              className="flex items-center justify-between rounded-xl border border-purple-400/40 bg-purple-500/20 px-4 py-2.5 text-xs lg:text-sm font-bold text-purple-200 hover:bg-purple-500/30"
            >
              <span>Unirse con Código</span>
              <LogIn className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Tarjeta 3: Recompensa Diaria */}
        <section className="flex min-w-[250px] sm:min-w-[280px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#191307] via-[#120e09] to-[#0b0b12] p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                <Gift className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs lg:text-sm font-extrabold uppercase text-white truncate">
                  Recompensa Diaria
                </h3>
                <p className="text-[11px] text-amber-200/80">
                  Racha: {streakStatus.currentDisplayStreak} días 🔥
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-amber-400/30 bg-black/40 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
              +{streakStatus.projectedRewardCoins} 🪙
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-zinc-400">
              {claimBannerMsg ? (
                <span className="font-semibold text-emerald-400">
                  {claimBannerMsg}
                </span>
              ) : streakStatus.canClaim ? (
                <span className="text-amber-200 font-medium">
                  {streakStatus.currentDisplayStreak > 0
                    ? "⚠️ ¡Parece que tu racha se está acabando! Reclama hoy."
                    : "¡Lista para reclamar!"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-zinc-200">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  {formatCountdown(streakStatus.msUntilNextClaim)}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!streakStatus.canClaim || claimingStreak}
              onClick={handleClaimDaily}
              className={cn(
                "w-full rounded-xl px-4 py-2 font-display text-xs font-black uppercase tracking-wider transition-all",
                streakStatus.canClaim
                  ? "bg-gradient-to-r from-amber-400 to-yellow-300 text-black shadow-[0_0_16px_rgba(251,191,36,0.4)] hover:brightness-105"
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

        {/* Tarjeta 4: Tienda */}
        <section className="flex min-w-[230px] sm:min-w-[250px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-purple-400/35 bg-gradient-to-br from-[#160b24] via-[#100a1a] to-[#0a0a12] p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-400/40 bg-purple-500/20 text-purple-300">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-xs lg:text-sm font-extrabold uppercase text-white">
                  Tienda Xela
                </h3>
                <p className="text-[11px] text-purple-200/75">
                  Artefactos y avatares
                </p>
              </div>
            </div>
            <Sparkles className="h-4 w-4 text-purple-300" />
          </div>

          <Link
            href="/shop"
            className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-white shadow-[0_0_14px_rgba(168,85,247,0.35)] hover:brightness-110"
          >
            Entrar a Tienda →
          </Link>
        </section>

        {/* Tarjeta 5: Ranking Global */}
        <section className="flex min-w-[230px] sm:min-w-[250px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-amber-400/35 bg-[#171208] p-3 lg:p-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xs lg:text-sm font-extrabold uppercase text-white">
                Ranking Global
              </h3>
              <p className="text-[11px] text-zinc-400">Top jugadores Xela</p>
            </div>
          </div>

          <Link
            href="/ranking"
            className="inline-flex w-full items-center justify-center rounded-xl bg-amber-400 px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-black shadow-[0_0_14px_rgba(251,191,36,0.35)] hover:bg-amber-300"
          >
            Ver Top Global →
          </Link>
        </section>
      </div>

      {/* SECCIÓN INFERIOR: Carrusel Horizontal de Personajes con Animación Idle y Mejoras con Monedas */}
      <section className="flex min-h-0 flex-[2] flex-col justify-between rounded-2xl border border-white/10 bg-[#0A0E17]/90 p-2.5 lg:p-3">
        <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 px-1">
          <span className="font-display text-[11px] lg:text-xs font-black uppercase tracking-wider text-cyan-300">
            Luchadores • Toca uno para mejorar Poder, Velocidad y Vida
          </span>
          <span className="text-[10px] text-zinc-400">
            Desliza →
          </span>
        </div>

        <div className="flex min-h-0 flex-1 items-center overflow-x-auto snap-x snap-mandatory gap-4 px-1 pb-1">
          {winterActive && (
            <WinterTreeWidget
              uid={user?.uid}
              profile={profile}
              onProfileUpdated={(updated) => setProfile(updated)}
            />
          )}
          {CHARACTERS.map((char, index) => {
            const unlocked = isCharacterUnlocked(char, wins, unlockedFighters);
            const active = selectedFighterId === char.id;
            const upgrades = getFighterUpgradeLevels(char.id, profile);
            const totalLevel = upgrades.power + upgrades.speed + upgrades.hp;
            const equippedSkin = getEquippedSkinForFighter(char.id, profile);

            return (
              <button
                key={char.id}
                type="button"
                onClick={() => {
                  if (unlocked) setSelectedFighterId(char.id);
                  setModalFighter(char);
                }}
                className={cn(
                  "group relative flex h-full min-w-[116px] sm:min-w-[132px] shrink-0 snap-start flex-col items-center justify-between rounded-xl border p-2 transition-all",
                  active
                    ? "border-cyan-400 bg-cyan-400/15 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
                    : "border-white/10 bg-black/55 hover:border-white/30",
                  !unlocked && "opacity-65"
                )}
              >
                <div className="flex w-full items-center justify-between text-[9px] font-bold">
                  <span
                    className="rounded px-1.5 py-0.5 uppercase"
                    style={{
                      backgroundColor: `${char.themeColor}22`,
                      color: char.themeColor,
                    }}
                  >
                    Nv.{totalLevel}
                  </span>
                  {!unlocked ? (
                    <Lock className="h-3 w-3 text-zinc-400" />
                  ) : active ? (
                    <span className="rounded bg-cyan-400 px-1.5 py-0.5 text-[8px] font-black text-black">
                      ACTIVO
                    </span>
                  ) : null}
                </div>

                <div className="flex min-h-0 flex-1 items-center justify-center py-1">
                  <FighterPreview
                    fighterId={char.id}
                    skin={equippedSkin}
                    alt={char.name}
                    animateIdle
                    grayscale={!unlocked}
                    className="h-12 w-12 sm:h-14 sm:w-14"
                  />
                </div>

                <span className="w-full truncate text-center font-display text-[11px] font-extrabold uppercase text-white">
                  {char.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
