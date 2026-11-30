"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Lock,
  LogIn,
  Play,
  PlusSquare,
  Swords,
  Users,
} from "lucide-react";
import type { AIDifficulty } from "@/types";
import {
  CHARACTERS,
  getCharacterById,
  isCharacterUnlocked,
} from "@/constants/characters";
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

export default function ArenaPage() {
  const router = useRouter();
  const { profile, selectedFighterId, setSelectedFighterId } = useAuth();
  const setMatchConfig = useGameStore((s) => s.setMatchConfig);

  const [difficulty, setDifficulty] = useState<AIDifficulty>("medium");
  const [aiOpponentId, setAiOpponentId] = useState<string>("nova");

  const wins = profile?.wins ?? 0;
  const unlockedFighters = profile?.unlockedFighters ?? [];
  const selectedChar = getCharacterById(selectedFighterId);

  const resolvedOpponentId = useMemo(() => {
    if (aiOpponentId !== selectedFighterId) return aiOpponentId;
    return selectedFighterId === "kai" ? "nova" : "kai";
  }, [aiOpponentId, selectedFighterId]);
  const opponentChar = getCharacterById(resolvedOpponentId);

  const currentDiff =
    DIFFICULTIES.find((d) => d.id === difficulty) ?? DIFFICULTIES[1];

  const handleCycleOpponent = (delta: 1 | -1) => {
    const candidates = CHARACTERS.filter((c) => c.id !== selectedFighterId);
    const idx = candidates.findIndex((c) => c.id === opponentChar.id);
    const nextIdx = (idx + delta + candidates.length) % candidates.length;
    const next = candidates[nextIdx] ?? candidates[0];
    if (next) setAiOpponentId(next.id);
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

  const handleStartPractice = () => {
    const sparringId = selectedFighterId === "kai" ? "nova" : "kai";
    const sparringChar = getCharacterById(sparringId);

    soundManager.stopLobbyBgm();
    soundManager.unlock();
    soundManager.playBell();

    setMatchConfig({
      mode: "ai",
      difficulty: "easy",
      playerFighterId: selectedFighterId,
      opponentFighterId: sparringChar.id,
      opponentName: `Práctica vs ${sparringChar.name}`,
    });

    router.push(
      `/fight?mode=ai&difficulty=easy&p1=${selectedFighterId}&p2=${sparringChar.id}&practice=1`
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 lg:space-y-6 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl lg:text-3xl font-black uppercase tracking-wide text-white flex items-center gap-2.5">
            <Swords className="h-6 w-6 lg:h-7 lg:w-7 text-cyan-400" />
            Modos de Arena
          </h1>
          <p className="text-xs lg:text-sm text-zinc-400">
            Elige tu modo de combate antes de entrar al ring
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:gap-5">
        {/* 1. COMBATE VS IA */}
        <section className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#0c1222] via-[#090d18] to-[#110b1c] p-4 lg:p-6 shadow-[0_0_28px_rgba(34,211,238,0.08)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Info + Dificultad */}
            <div className="space-y-3 lg:max-w-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 lg:h-12 lg:w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-400/15 text-cyan-300">
                  <Bot className="h-5 w-5 lg:h-6 lg:w-6" />
                </div>
                <div>
                  <h2 className="font-display text-base lg:text-xl font-extrabold uppercase text-white">
                    Combate vs IA
                  </h2>
                  <p className="text-xs lg:text-sm text-zinc-400">
                    Enfréntate a la inteligencia artificial y gana hasta +50 Coins
                  </p>
                </div>
              </div>

              {/* Selector de dificultad */}
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 p-1 w-fit">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff.id;
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      onClick={() => setDifficulty(diff.id)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                        active
                          ? "bg-cyan-400 text-black shadow-[0_0_12px_rgba(34,211,238,0.4)]"
                          : "text-zinc-400 hover:text-white"
                      )}
                    >
                      {diff.label} (+{diff.reward})
                    </button>
                  );
                })}
              </div>

              {/* Selector rápido de luchador */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Tu luchador: <span style={{ color: selectedChar.themeColor }}>{selectedChar.name}</span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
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
                        title={unlocked ? char.name : `${char.name} (Bloqueado)`}
                        className={cn(
                          "relative flex h-9 w-9 items-center justify-center rounded-lg border p-1 transition-all",
                          active
                            ? "border-cyan-400 bg-cyan-400/20"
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
              </div>
            </div>

            {/* Centro: VS + Rival */}
            <div className="flex items-center justify-center gap-4 lg:gap-6">
              <div className="flex flex-col items-center">
                <div
                  className="flex h-20 w-20 lg:h-28 lg:w-28 items-center justify-center rounded-2xl border bg-black/50 p-2"
                  style={{ borderColor: `${selectedChar.themeColor}88` }}
                >
                  <img
                    src={`/characters/${selectedChar.id}.svg`}
                    alt={selectedChar.name}
                    className="h-full w-full object-contain"
                  />
                </div>
                <span
                  className="mt-1 text-xs font-bold uppercase"
                  style={{ color: selectedChar.themeColor }}
                >
                  {selectedChar.name}
                </span>
              </div>

              <span className="font-display text-2xl lg:text-3xl font-black italic text-cyan-300">
                VS
              </span>

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCycleOpponent(-1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                    aria-label="Rival anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div
                    className="flex h-20 w-20 lg:h-28 lg:w-28 items-center justify-center rounded-2xl border bg-black/50 p-2"
                    style={{ borderColor: `${opponentChar.themeColor}88` }}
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
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                    aria-label="Siguiente rival"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <span
                  className="mt-1 text-xs font-bold uppercase"
                  style={{ color: opponentChar.themeColor }}
                >
                  {opponentChar.name}
                </span>
              </div>
            </div>

            {/* Botón Iniciar */}
            <button
              type="button"
              onClick={handleStartAIFight}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-6 py-3.5 font-display text-sm lg:text-base font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              Iniciar
            </button>
          </div>
        </section>

        {/* 2. DUELO PRIVADO 1V1 */}
        <section className="rounded-2xl border border-purple-500/30 bg-gradient-to-br from-[#120b1f] via-[#0b0d18] to-[#0a1020] p-4 lg:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 lg:h-14 lg:w-14 shrink-0 items-center justify-center rounded-xl border border-purple-400/40 bg-purple-500/20 text-purple-300">
                <Users className="h-6 w-6 lg:h-7 lg:w-7" />
              </div>
              <div>
                <h2 className="font-display text-base lg:text-xl font-extrabold uppercase text-white">
                  Duelo Privado 1v1
                </h2>
                <p className="text-xs lg:text-sm text-zinc-400">
                  Crea una sala privada o únete con el código de 6 letras de tu amigo
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/create-room"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3 font-display text-xs lg:text-sm font-black uppercase tracking-wider text-white shadow-[0_0_16px_rgba(59,130,246,0.4)] transition-transform hover:scale-[1.02]"
              >
                <PlusSquare className="h-4 w-4" />
                Crear Sala
              </Link>
              <Link
                href="/join-room"
                className="inline-flex items-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/20 px-5 py-3 font-display text-xs lg:text-sm font-black uppercase tracking-wider text-purple-200 transition-colors hover:bg-purple-500/30"
              >
                <LogIn className="h-4 w-4" />
                Unirse con código
              </Link>
            </div>
          </div>
        </section>

        {/* 3. MODO PRÁCTICA */}
        <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#081915] via-[#090f14] to-[#0a0c14] p-4 lg:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="flex h-11 w-11 lg:h-14 lg:w-14 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
                <Dumbbell className="h-6 w-6 lg:h-7 lg:w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base lg:text-xl font-extrabold uppercase text-white">
                  Modo Práctica
                </h2>
                <p className="text-xs lg:text-sm text-zinc-400">
                  Prueba combos y movimientos de{" "}
                  <span
                    className="font-bold"
                    style={{ color: selectedChar.themeColor }}
                  >
                    {selectedChar.name}
                  </span>{" "}
                  ({selectedChar.moves.light}, {selectedChar.moves.heavy},{" "}
                  {selectedChar.moves.special})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartPractice}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-6 py-3 font-display text-xs lg:text-sm font-black uppercase tracking-wider text-black shadow-[0_0_18px_rgba(52,211,153,0.4)] transition-transform hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              Entrar a Práctica
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
