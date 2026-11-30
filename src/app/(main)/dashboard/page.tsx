"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Home,
  Swords,
  Users,
  ShoppingBag,
  Trophy,
  User as UserIcon,
  LogOut,
  Pencil,
  Check,
  X,
  Zap,
  Flame,
  Coins,
  Plus,
  Gift,
  Clock,
  ChevronRight,
  PlusSquare,
  LogIn,
  Volume2,
  VolumeX,
  Lock,
  Sparkles,
} from "lucide-react";
import type { AIDifficulty } from "@/types";
import {
  CHARACTERS,
  getCharacterById,
  isCharacterUnlocked,
} from "@/constants/characters";
import { getAvatarById } from "@/constants/avatars";
import {
  claimDailyStreakReward,
  getDailyStreakStatus,
  updateUserProfileData,
} from "@/lib/firestore";
import { signOutUser } from "@/lib/auth";
import { soundManager } from "@/game/SoundManager";
import { useAuth } from "@/hooks/useAuth";
import { useGameStore } from "@/stores/useGameStore";
import { Logo } from "@/components/Logo";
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
  const [audioMuted, setAudioMuted] = useState(() => soundManager.getState().muted);

  // Edición rápida de apodo
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return soundManager.subscribe((state) => {
      setAudioMuted(state.muted);
    });
  }, []);

  const wins = profile?.wins ?? 0;
  const coins = profile?.coins ?? 0;
  const rankingPoints = profile?.rankingPoints ?? 1000;
  const winStreak = profile?.winStreak ?? 0;
  const unlockedFighters = profile?.unlockedFighters ?? [];
  const displayName = profile?.displayName || "Luchador";
  const avatar = getAvatarById(profile?.avatarId);

  const selectedChar = getCharacterById(selectedFighterId);
  const resolvedOpponentId = useMemo(() => {
    if (aiOpponentId !== selectedFighterId) return aiOpponentId;
    return selectedFighterId === "kai" ? "nova" : "kai";
  }, [aiOpponentId, selectedFighterId]);
  const opponentChar = getCharacterById(resolvedOpponentId);

  const streakStatus = getDailyStreakStatus(profile, nowMs);

  const handleStartEditingName = () => {
    setDraftName(displayName);
    setEditingName(true);
  };

  const handleSaveName = async () => {
    const clean = draftName.trim();
    if (!user || clean.length < 2 || savingName) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      const updated = await updateUserProfileData(user.uid, {
        displayName: clean.slice(0, 24),
        avatarId: profile?.avatarId ?? avatar.id,
      });
      if (updated) {
        setProfile(updated);
      }
    } catch (err) {
      console.error("Error actualizando apodo:", err);
    } finally {
      setSavingName(false);
      setEditingName(false);
    }
  };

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
      opponentName: `IA ${opponentChar.name} (${DIFFICULTIES.find((d) => d.id === difficulty)?.label})`,
    });

    router.push(
      `/fight?mode=ai&difficulty=${difficulty}&p1=${selectedFighterId}&p2=${opponentChar.id}`
    );
  };

  const handleCycleOpponent = () => {
    const candidates = CHARACTERS.filter((c) => c.id !== selectedFighterId);
    const idx = candidates.findIndex((c) => c.id === opponentChar.id);
    const next = candidates[(idx + 1) % candidates.length] ?? candidates[0];
    if (next) setAiOpponentId(next.id);
  };

  const handleSignOut = async () => {
    await signOutUser();
    router.replace("/login");
  };

  const sidebarItems = [
    {
      label: "Inicio",
      icon: Home,
      active: true,
      onClick: () => router.push("/dashboard"),
    },
    {
      label: "Arena",
      icon: Swords,
      active: false,
      onClick: handleStartAIFight,
    },
    {
      label: "Luchadores",
      icon: Users,
      active: false,
      onClick: () => router.push("/fighters"),
    },
    {
      label: "Tienda",
      icon: ShoppingBag,
      active: false,
      onClick: () => router.push("/shop"),
    },
    {
      label: "Ranking",
      icon: Trophy,
      active: false,
      onClick: () => router.push("/ranking"),
    },
    {
      label: "Perfil",
      icon: UserIcon,
      active: false,
      onClick: () => router.push("/profile"),
    },
  ];

  return (
    <div className="fixed inset-0 z-20 flex h-[100dvh] w-screen overflow-hidden bg-[#050507] text-white">
      {/* Fondo ambiental cyber-arcade */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-purple-500/10 blur-3xl" />
      </div>

      {/* 2. BARRA LATERAL IZQUIERDA (Sidebar Vertical Compacta) */}
      <aside className="relative z-10 flex w-16 shrink-0 flex-col justify-between border-r border-white/10 bg-[#08080e]/95 px-1.5 py-2.5 backdrop-blur-xl sm:w-40 sm:px-2.5 sm:py-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-center px-1 py-1 sm:justify-start">
            <Logo size="sm" />
          </div>

          <nav className="mt-1 flex flex-col gap-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  title={item.label}
                  className={cn(
                    "flex items-center justify-center gap-2.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-all sm:justify-start sm:px-3",
                    item.active
                      ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]"
                      : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden truncate sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          title="Salir"
          className="flex items-center justify-center gap-2.5 rounded-xl border border-red-500/20 bg-red-500/10 px-2 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 sm:justify-start sm:px-3"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </aside>

      {/* CONTENIDO PRINCIPAL DERECHO */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* 1. BARRA SUPERIOR COMPACTA (Top Bar) */}
        <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#08080e]/90 px-3 py-1.5 backdrop-blur-xl sm:h-14 sm:px-4">
          {/* Izquierda: Avatar luchador activo + Hola + Lápiz + Luchador activo */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-black/70 p-1 sm:h-10 sm:w-10"
              style={{
                borderColor: `${selectedChar.themeColor}88`,
                boxShadow: `0 0 12px ${selectedChar.themeColor}33`,
              }}
            >
              <img
                src={`/characters/${selectedChar.id}.svg`}
                alt={selectedChar.name}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0 leading-tight">
              {editingName ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={24}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleSaveName();
                      if (e.key === "Escape") setEditingName(false);
                    }}
                    className="w-28 rounded-md border border-cyan-400/50 bg-zinc-900 px-2 py-0.5 text-xs font-semibold text-white outline-none sm:w-36"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveName()}
                    disabled={savingName}
                    className="rounded bg-cyan-400/20 p-1 text-cyan-300 hover:bg-cyan-400/30"
                    title="Guardar"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="rounded bg-white/10 p-1 text-zinc-400 hover:text-white"
                    title="Cancelar"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-display text-xs font-bold text-white sm:text-sm">
                    Hola, {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleStartEditingName}
                    className="rounded p-0.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-cyan-300"
                    title="Editar apodo"
                    aria-label="Editar apodo"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </div>
              )}

              <p className="truncate text-[10px] text-zinc-400 sm:text-[11px]">
                Luchador activo:{" "}
                <span
                  className="font-semibold"
                  style={{ color: selectedChar.themeColor }}
                >
                  {selectedChar.name}
                </span>
              </p>
            </div>
          </div>

          {/* Centro: Estadísticas con iconos neón */}
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-3 py-1 md:flex">
            <div className="flex items-center gap-1.5 px-1.5">
              <Zap className="h-3.5 w-3.5 text-cyan-400" />
              <div className="leading-none">
                <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Puntos
                </p>
                <p className="font-mono text-xs font-bold text-cyan-300">
                  {rankingPoints}
                </p>
              </div>
            </div>

            <div className="h-5 w-px bg-white/10" />

            <div className="flex items-center gap-1.5 px-1.5">
              <Trophy className="h-3.5 w-3.5 text-emerald-400" />
              <div className="leading-none">
                <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Victorias
                </p>
                <p className="font-mono text-xs font-bold text-emerald-300">
                  {wins}
                </p>
              </div>
            </div>

            <div className="h-5 w-px bg-white/10" />

            <div className="flex items-center gap-1.5 px-1.5">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <div className="leading-none">
                <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Racha
                </p>
                <p className="font-mono text-xs font-bold text-amber-300">
                  {winStreak}
                </p>
              </div>
            </div>
          </div>

          {/* Derecha: Monedas Xela + Botón + + Audio + Perfil/Salir */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 py-1 pl-2.5 pr-1">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono text-xs font-bold text-amber-300">
                {coins.toLocaleString("es-MX")}
              </span>
              <Link
                href="/shop"
                className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-lg bg-amber-400 text-black transition-colors hover:bg-amber-300"
                title="Ir a la tienda"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.toggleMute();
              }}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 transition-colors",
                audioMuted ? "text-rose-400" : "text-zinc-300 hover:text-white"
              )}
              title={audioMuted ? "Activar música" : "Silenciar música"}
            >
              {audioMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <Link
              href="/profile"
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900/80 p-1 pr-2 transition-colors hover:border-cyan-400/40"
              title="Mi Perfil"
            >
              <img
                src={avatar.src}
                alt={avatar.name}
                className="h-6 w-6 rounded-lg object-cover"
              />
              <span className="hidden text-[11px] font-semibold text-zinc-200 lg:inline">
                Perfil
              </span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/20"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* CUERPO PRINCIPAL: AREA CENTRAL + FILA INFERIOR */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2.5 sm:gap-3 sm:p-3.5">
          {/* 3. AREA CENTRAL Y DERECHA (Grid 2 Columnas en Horizontal: ~60% / ~40%) */}
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 sm:gap-3">
            {/* TARJETA PRINCIPAL (~60% ancho = 7 cols) */}
            <section className="relative col-span-7 flex min-h-0 flex-col justify-between overflow-hidden rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-[#0c111d] via-[#090b12] to-[#110b1c] p-3 shadow-[0_0_30px_rgba(34,211,238,0.08)] sm:p-4">
              <div
                className="pointer-events-none absolute -left-12 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
                style={{ backgroundColor: selectedChar.themeColor }}
              />
              <div
                className="pointer-events-none absolute -right-12 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
                style={{ backgroundColor: opponentChar.themeColor }}
              />

              {/* Cabecera Combate Rápido */}
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-white sm:text-lg">
                    Combate rápido
                  </h2>
                  <span className="rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    Modo recomendado
                  </span>
                </div>

                {/* Dificultad compacta */}
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/50 p-0.5">
                  {DIFFICULTIES.map((diff) => {
                    const active = difficulty === diff.id;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => setDifficulty(diff.id)}
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[10px] font-bold transition-all sm:text-[11px]",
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

              {/* Escaparate VS: Luchador seleccionado VS Rival */}
              <div className="relative my-1 flex min-h-0 flex-1 items-center justify-around gap-2">
                {/* Tu luchador */}
                <div className="flex flex-col items-center">
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-2xl border bg-black/50 p-1.5 sm:h-24 sm:w-24"
                    style={{
                      borderColor: `${selectedChar.themeColor}88`,
                      boxShadow: `0 0 22px ${selectedChar.themeColor}30`,
                    }}
                  >
                    <img
                      src={`/characters/${selectedChar.id}.svg`}
                      alt={selectedChar.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span
                    className="mt-1 text-xs font-extrabold uppercase tracking-wide sm:text-sm"
                    style={{ color: selectedChar.themeColor }}
                  >
                    {selectedChar.name}
                  </span>
                </div>

                {/* VS luminoso central */}
                <div className="flex flex-col items-center">
                  <span className="font-display text-2xl font-black italic tracking-tighter text-cyan-300 drop-shadow-[0_0_14px_rgba(34,211,238,0.8)] sm:text-4xl">
                    VS
                  </span>
                  <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-widest text-zinc-400">
                    +{DIFFICULTIES.find((d) => d.id === difficulty)?.reward ?? 35} Coins
                  </span>
                </div>

                {/* Rival IA (clic para rotar rival) */}
                <button
                  type="button"
                  onClick={handleCycleOpponent}
                  title="Cambiar rival"
                  className="group flex flex-col items-center"
                >
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-2xl border bg-black/50 p-1.5 transition-transform group-hover:scale-105 sm:h-24 sm:w-24"
                    style={{
                      borderColor: `${opponentChar.themeColor}88`,
                      boxShadow: `0 0 22px ${opponentChar.themeColor}30`,
                    }}
                  >
                    <img
                      src={`/characters/${opponentChar.id}.svg`}
                      alt={opponentChar.name}
                      className="h-full w-full -scale-x-100 object-contain"
                    />
                  </div>
                  <span
                    className="mt-1 text-xs font-extrabold uppercase tracking-wide sm:text-sm"
                    style={{ color: opponentChar.themeColor }}
                  >
                    {opponentChar.name} ↻
                  </span>
                </button>
              </div>

              {/* Selector rápido de luchador + Botón JUGAR 1 VS 1 */}
              <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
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
                          unlocked
                            ? char.name
                            : `${char.name} (Bloqueado)`
                        }
                        className={cn(
                          "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border p-1 transition-all",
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

                <button
                  type="button"
                  onClick={handleStartAIFight}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-2.5 font-display text-xs font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.02] hover:from-cyan-300 hover:to-sky-300 active:scale-[0.98] sm:text-sm"
                >
                  JUGAR 1 VS 1
                  <ChevronRight className="h-4 w-4 stroke-[3]" />
                </button>
              </div>
            </section>

            {/* COLUMNA DERECHA (~40% ancho = 5 cols, 2 tarjetas apiladas) */}
            <div className="col-span-5 flex min-h-0 flex-col gap-2.5 sm:gap-3">
              {/* Arriba: Recompensa Diaria */}
              <section className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#191307] via-[#120e09] to-[#0b0b12] p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-white sm:text-sm">
                        Recompensa diaria
                      </h3>
                      <p className="text-[10px] text-amber-200/80 sm:text-xs">
                        Racha: {streakStatus.currentDisplayStreak} días 🔥
                      </p>
                    </div>
                  </div>

                  <span className="rounded-lg border border-amber-400/30 bg-black/40 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                    +{streakStatus.projectedRewardCoins} 🪙
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 text-[10px] text-zinc-400 sm:text-xs">
                    {claimBannerMsg ? (
                      <span className="font-semibold text-emerald-400">
                        {claimBannerMsg}
                      </span>
                    ) : streakStatus.canClaim ? (
                      <span className="text-amber-200">
                        ¡Lista para reclamar hoy!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
                        <Clock className="h-3 w-3 text-amber-400" />
                        {formatCountdown(streakStatus.msUntilNextClaim)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!streakStatus.canClaim || claimingStreak}
                    onClick={handleClaimDaily}
                    className={cn(
                      "shrink-0 rounded-xl px-3.5 py-2 font-display text-xs font-black uppercase tracking-wider transition-all",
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

              {/* Abajo: Tienda */}
              <section className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-purple-400/35 bg-gradient-to-br from-[#160b24] via-[#100a1a] to-[#0a0a12] p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-400/40 bg-purple-500/20 text-purple-300 shadow-[0_0_14px_rgba(168,85,247,0.25)]">
                      <ShoppingBag className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-white sm:text-sm">
                        Tienda
                      </h3>
                      <p className="text-[10px] text-purple-200/75 sm:text-xs">
                        Cofres, artefactos y luchadores
                      </p>
                    </div>
                  </div>
                  <Sparkles className="h-4 w-4 shrink-0 text-purple-300" />
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] text-zinc-400 sm:text-xs">
                    Mejora tus stats en combate
                  </span>
                  <Link
                    href="/shop"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 px-3.5 py-2 font-display text-xs font-black uppercase tracking-wider text-white shadow-[0_0_16px_rgba(168,85,247,0.35)] transition-transform hover:scale-[1.02]"
                  >
                    Entrar →
                  </Link>
                </div>
              </section>
            </div>
          </div>

          {/* 4. FILA INFERIOR (3 Tarjetas Compactas) */}
          <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
            {/* Crear sala (botón azul) */}
            <Link
              href="/create-room"
              className="flex items-center justify-between gap-2 rounded-2xl border border-blue-500/35 bg-[#0a1020] px-3 py-2.5 transition-all hover:border-blue-400/60 sm:px-4"
            >
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                  Crear sala
                </p>
                <p className="hidden truncate text-[10px] text-zinc-400 sm:block">
                  1 vs 1 con amigos
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-500 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]">
                <PlusSquare className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Crear</span>
              </span>
            </Link>

            {/* Unirse (botón morado) */}
            <Link
              href="/join-room"
              className="flex items-center justify-between gap-2 rounded-2xl border border-purple-500/35 bg-[#120b1f] px-3 py-2.5 transition-all hover:border-purple-400/60 sm:px-4"
            >
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                  Unirse
                </p>
                <p className="hidden truncate text-[10px] text-zinc-400 sm:block">
                  Código de 6 letras
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-purple-500 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(168,85,247,0.4)]">
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Entrar</span>
              </span>
            </Link>

            {/* Ranking Global (botón dorado) */}
            <Link
              href="/ranking"
              className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-[#171208] px-3 py-2.5 transition-all hover:border-amber-300/60 sm:px-4"
            >
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                  Ranking Global
                </p>
                <p className="hidden truncate text-[10px] text-zinc-400 sm:block">
                  Top jugadores Xela
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-black shadow-[0_0_12px_rgba(251,191,36,0.4)]">
                <Trophy className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Ver Top</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
