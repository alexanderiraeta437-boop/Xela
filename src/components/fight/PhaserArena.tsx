"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  LogOut,
  Maximize2,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type Phaser from "phaser";
import { getCharacterById } from "@/constants/characters";
import { getFighterUpgradeLevels } from "@/lib/upgrades";
import { getEquippedSkinForFighter } from "@/lib/skins";
import {
  DEFAULT_CONTROLS_LAYOUT,
  getControlsLayout,
  type ControlsLayout,
} from "@/lib/controlsLayout";
import { soundManager } from "@/game/SoundManager";
import { recordMatchResult } from "@/lib/firestore";
import { leaveRoom, resetRoomForRematch } from "@/lib/rtdb";
import { useAuth } from "@/hooks/useAuth";
import { useGameStore } from "@/stores/useGameStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { FighterPreview } from "@/components/fighters/FighterPreview";
import { cn } from "@/lib/utils";

export function PhaserArena() {
  const router = useRouter();
  const arenaWrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const savedResultRef = useRef(false);

  const { user, profile, setProfile } = useAuth();
  const {
    mode,
    difficulty,
    isPractice,
    roomCode,
    role,
    playerFighterId,
    opponentFighterId,
    opponentName,
    hud,
    lastResult,
    setHud,
    setLastResult,
    setVirtualButton,
    triggerVirtualAttack,
    resetFightState,
  } = useGameStore();

  const [rematchNonce, setRematchNonce] = useState(0);
  const [savingStats, setSavingStats] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [audioMuted, setAudioMuted] = useState(() => soundManager.getState().muted);
  const [showTouchControls, setShowTouchControls] = useState(false);
  const [controlsLayout, setControlsLayout] = useState<ControlsLayout>(
    () => DEFAULT_CONTROLS_LAYOUT
  );

  useEffect(() => {
    setControlsLayout(getControlsLayout());
  }, []);

  const equippedArtifactsRef = useRef<string[]>(
    profile?.equippedArtifacts?.[playerFighterId] ?? []
  );

  useEffect(() => {
    equippedArtifactsRef.current =
      profile?.equippedArtifacts?.[playerFighterId] ?? [];
  }, [profile?.equippedArtifacts, playerFighterId]);

  useEffect(() => {
    return soundManager.subscribe((state) => {
      setAudioMuted(state.muted);
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkTouch = () => {
      const native = Capacitor.isNativePlatform();
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      const smallViewport = window.innerWidth < 1024;
      setShowTouchControls(native || coarse || smallViewport);
    };
    checkTouch();
    window.addEventListener("resize", checkTouch);
    return () => window.removeEventListener("resize", checkTouch);
  }, []);

  const isGuest = mode === "multiplayer" && role === "guest";
  const p1Char = getCharacterById(isGuest ? opponentFighterId : playerFighterId);
  const p2Char = getCharacterById(isGuest ? playerFighterId : opponentFighterId);
  const p1Name = isGuest ? opponentName : profile?.displayName || "Tú";
  const p2Name = isGuest ? profile?.displayName || "Tú" : opponentName;

  useEffect(() => {
    if (!containerRef.current || !user) return;
    savedResultRef.current = false;

    let cancelled = false;

    const bootPhaser = async () => {
      const { createXelaGame } = await import("@/game/createXelaGame");
      if (cancelled || !containerRef.current) return;

      gameRef.current = createXelaGame(containerRef.current, {
        mode,
        difficulty,
        isPractice,
        roomCode,
        role,
        playerFighterId,
        opponentFighterId,
        playerUid: user.uid,
        opponentName,
        playerEquippedArtifacts: equippedArtifactsRef.current,
        playerFighterUpgrades: getFighterUpgradeLevels(playerFighterId, profile),
        playerSkinId: getEquippedSkinForFighter(playerFighterId, profile).id,
        getVirtualControls: () => useGameStore.getState().virtualControls,
        onHudUpdate: (partial) => setHud(partial),
        onMatchEnd: async ({
          won,
          remainingHp,
          durationSeconds,
          playerRoundsWon,
          opponentRoundsWon,
        }) => {
          if (savedResultRef.current) return;
          savedResultRef.current = true;
          setSavingStats(true);

          try {
            const res = await recordMatchResult({
              uid: user.uid,
              won,
              mode,
              difficulty,
            });
            setProfile(res.updatedProfile);
            setLastResult({
              won,
              mode,
              difficulty,
              playerFighterId,
              opponentFighterId,
              opponentName,
              pointsDelta: res.pointsDelta,
              coinsEarned: res.coinsEarned,
              newlyUnlockedFighters: res.newlyUnlocked,
              remainingHp,
              durationSeconds,
              playerRoundsWon,
              opponentRoundsWon,
            });
          } catch (err) {
            console.error("Error guardando resultado:", err);
            setLastResult({
              won,
              mode,
              difficulty,
              playerFighterId,
              opponentFighterId,
              opponentName,
              pointsDelta: 0,
              coinsEarned: won ? 20 : 5,
              newlyUnlockedFighters: [],
              remainingHp,
              durationSeconds,
              playerRoundsWon,
              opponentRoundsWon,
            });
          } finally {
            setSavingStats(false);
          }
        },
      });
    };

    void bootPhaser();

    return () => {
      cancelled = true;
      soundManager.stopBattleBgm();
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [
    user,
    mode,
    difficulty,
    isPractice,
    roomCode,
    role,
    playerFighterId,
    opponentFighterId,
    opponentName,
    rematchNonce,
    setHud,
    setLastResult,
    setProfile,
  ]);

  useEffect(() => {
    if (!isPractice) {
      setTutorialStep(-1);
      return;
    }
    setTutorialStep(0);
  }, [isPractice]);

  useEffect(() => {
    if (!isPractice || tutorialStep < 0 || tutorialStep >= 4) return;
    const onKey = (e: KeyboardEvent) => {
      if (tutorialStep === 0 && (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "KeyA" || e.code === "KeyD")) {
        setTutorialStep(1);
      } else if (tutorialStep === 1 && (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space")) {
        setTutorialStep(2);
      } else if (tutorialStep === 2 && (e.code === "ArrowDown" || e.code === "KeyS")) {
        setTutorialStep(3);
      } else if (tutorialStep === 3 && (e.code === "KeyJ" || e.code === "KeyK" || e.code === "KeyL")) {
        setTutorialStep(4);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPractice, tutorialStep]);

  useEffect(() => {
    if (!lastResult) return;
    const timer = setTimeout(() => {
      soundManager.startLobbyBgm();
    }, 1500);
    return () => clearTimeout(timer);
  }, [lastResult]);

  const handleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && arenaWrapperRef.current) {
        await arenaWrapperRef.current.requestFullscreen();
        if (
          typeof screen !== "undefined" &&
          screen.orientation &&
          "lock" in screen.orientation
        ) {
          await (
            screen.orientation as { lock: (o: string) => Promise<void> }
          )
            .lock("landscape")
            .catch(() => {});
        }
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorar si el navegador restringe fullscreen
    }
  };

  const handleRematch = async () => {
    soundManager.stopLobbyBgm();
    soundManager.stopBattleBgm();
    soundManager.unlock();
    soundManager.playBell();
    resetFightState();

    if (mode === "multiplayer" && roomCode && role) {
      try {
        await resetRoomForRematch(roomCode);
      } catch (err) {
        console.error("Error reiniciando sala para revancha:", err);
      }

      if (role === "host") {
        router.push(`/create-room?code=${roomCode}`);
      } else {
        router.push(`/join-room?code=${roomCode}`);
      }
      return;
    }

    setRematchNonce((n) => n + 1);
  };

  const handleExitArena = async () => {
    soundManager.stopBattleBgm();
    if (mode === "multiplayer" && roomCode && role) {
      try {
        await leaveRoom(roomCode, role);
      } catch (err) {
        console.error("Error al salir de la sala:", err);
      }
    }
    resetFightState();
    router.push("/dashboard");
  };

  const holdProps = (btn: "left" | "right" | "jump" | "block") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      soundManager.unlock();
      setVirtualButton(btn, true);
      if (isPractice) {
        if (tutorialStep === 0 && (btn === "left" || btn === "right")) setTutorialStep(1);
        else if (tutorialStep === 1 && btn === "jump") setTutorialStep(2);
        else if (tutorialStep === 2 && btn === "block") setTutorialStep(3);
      }
    },
    onPointerUp: () => setVirtualButton(btn, false),
    onPointerLeave: () => setVirtualButton(btn, false),
    onPointerCancel: () => setVirtualButton(btn, false),
  });

  const TUTORIAL_STEPS = [
    {
      title: "Paso 1: Movimiento",
      desc: "Muévete a la izquierda o derecha usando la cruceta o las teclas [A / D] / [← / →].",
    },
    {
      title: "Paso 2: Salto",
      desc: "Salta para esquivar o atacar desde el aire con el botón de Salto o [W / ↑].",
    },
    {
      title: "Paso 3: Bloqueo / Esquiva",
      desc: "Mantén Bloqueo o [S / ↓] para reducir daño y cubrirte.",
    },
    {
      title: "Paso 4: Golpes y Habilidades",
      desc: "Prueba tus ataques Ligero [J], Fuerte [K] y tu habilidad especial K.O. [L].",
    },
    {
      title: "¡Listo para la Arena!",
      desc: "Has completado el tutorial. Sigue practicando libremente o sal cuando quieras.",
    },
  ];

  const localEnergy = isGuest ? hud.p2Energy : hud.p1Energy;

  return (
    <div
      ref={arenaWrapperRef}
      onPointerDown={() => soundManager.unlock()}
      className="fixed inset-0 z-40 flex h-[100dvh] w-screen flex-col overflow-hidden bg-black select-none"
    >
      {/* HUD Superior Compacto y Flotante */}
      <div className="relative z-20 border-b border-white/10 bg-[#0A0E17]/90 px-3 py-2 backdrop-blur-md sm:px-6 sm:py-2.5">
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 sm:gap-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleExitArena}
            className="h-8 px-2 text-xs text-zinc-400 hover:text-white"
            title={
              mode === "multiplayer" && role === "host"
                ? "Cerrar sala y salir"
                : "Salir del combate"
            }
          >
            <LogOut className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">Salir</span>
          </Button>

          {/* P1 */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <img
                  src={`/characters/${p1Char.id}.svg`}
                  alt={p1Char.name}
                  className="hidden h-7 w-7 rounded-md border border-white/10 bg-black object-contain sm:block"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-bold text-white sm:text-sm">
                    {p1Name}
                  </p>
                  <p
                    className="truncate text-[10px] font-semibold uppercase"
                    style={{ color: p1Char.themeColor }}
                  >
                    {p1Char.name}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-zinc-300">
                {hud.p1Hp}/{hud.p1MaxHp}
              </span>
            </div>

            <Progress
              value={hud.p1Hp}
              max={hud.p1MaxHp}
              indicatorColor={p1Char.themeColor}
              className="h-2 sm:h-2.5"
            />
            <div className="flex items-center justify-between gap-2">
              <Progress
                value={hud.p1Energy}
                max={100}
                indicatorColor="#00F0FF"
                className="h-1"
              />
              <div className="flex shrink-0 items-center gap-1" title="Rounds ganados P1">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "h-2.5 w-2.5 rounded-full border transition-all",
                      idx < hud.p1RoundsWon
                        ? "border-white shadow-[0_0_8px_rgba(0,240,255,0.85)]"
                        : "border-white/25 bg-zinc-900"
                    )}
                    style={
                      idx < hud.p1RoundsWon
                        ? { backgroundColor: p1Char.themeColor }
                        : undefined
                    }
                  />
                ))}
              </div>
              {hud.comboP1 > 1 && (
                <Badge variant="accent" className="px-1.5 py-0 text-[9px]">
                  {hud.comboP1}x
                </Badge>
              )}
            </div>
          </div>

          {/* Timer + Round + Sala */}
          <div className="flex flex-col items-center justify-center rounded-lg border border-white/15 bg-black px-2.5 py-1 sm:px-4">
            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400">
              {hud.currentRound === 3 ? "DESEMPATE" : `ROUND ${hud.currentRound}`}
            </span>
            <span className="font-mono text-lg font-bold leading-none text-white sm:text-2xl">
              {String(hud.timer).padStart(2, "0")}
            </span>
            {mode === "multiplayer" && roomCode && (
              <span className="mt-0.5 font-mono text-[9px] tracking-wider text-cyan-400">
                {roomCode}
              </span>
            )}
          </div>

          {/* P2 */}
          <div className="space-y-1 text-right">
            <div className="flex flex-row-reverse items-center justify-between gap-2">
              <div className="flex min-w-0 flex-row-reverse items-center gap-1.5">
                <img
                  src={`/characters/${p2Char.id}.svg`}
                  alt={p2Char.name}
                  className="hidden h-7 w-7 rounded-md border border-white/10 bg-black object-contain sm:block"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-bold text-white sm:text-sm">
                    {p2Name}
                  </p>
                  <p
                    className="truncate text-[10px] font-semibold uppercase"
                    style={{ color: p2Char.themeColor }}
                  >
                    {p2Char.name}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-zinc-300">
                {hud.p2Hp}/{hud.p2MaxHp}
              </span>
            </div>

            <Progress
              value={hud.p2Hp}
              max={hud.p2MaxHp}
              indicatorColor={p2Char.themeColor}
              className="h-2 sm:h-2.5"
            />
            <div className="flex flex-row-reverse items-center justify-between gap-2">
              <Progress
                value={hud.p2Energy}
                max={100}
                indicatorColor="#00F0FF"
                className="h-1"
              />
              <div className="flex shrink-0 items-center gap-1" title="Rounds ganados P2">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "h-2.5 w-2.5 rounded-full border transition-all",
                      idx < hud.p2RoundsWon
                        ? "border-white shadow-[0_0_8px_rgba(255,30,66,0.85)]"
                        : "border-white/25 bg-zinc-900"
                    )}
                    style={
                      idx < hud.p2RoundsWon
                        ? { backgroundColor: p2Char.themeColor }
                        : undefined
                    }
                  />
                ))}
              </div>
              {hud.comboP2 > 1 && (
                <Badge variant="accent" className="px-1.5 py-0 text-[9px]">
                  {hud.comboP2}x
                </Badge>
              )}
            </div>
          </div>

          {/* Controles de Audio y Pantalla Completa */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                soundManager.unlock();
                soundManager.toggleMute();
              }}
              className={cn(
                "h-8 w-8 p-0 hover:text-white",
                audioMuted ? "text-rose-400" : "text-zinc-400"
              )}
              title={audioMuted ? "Activar audio" : "Silenciar audio"}
              aria-label={audioMuted ? "Activar audio" : "Silenciar audio"}
            >
              {audioMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleFullscreen}
              className="h-8 w-8 p-0 text-zinc-400 hover:text-white"
              title="Pantalla completa"
              aria-label="Pantalla completa"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Área Principal del Juego */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <div
          ref={containerRef}
          className="h-full w-full max-h-full max-w-full touch-none select-none [&>canvas]:mx-auto [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:object-contain"
        />

        {/* Tutorial Guiado estilo Brawl Stars en Modo Práctica */}
        {isPractice && tutorialStep >= 0 && tutorialStep < TUTORIAL_STEPS.length && (
          <div className="pointer-events-auto absolute top-3 left-1/2 z-30 w-[92%] max-w-md -translate-x-1/2 rounded-2xl border border-amber-400/60 bg-[#0A0E17]/90 px-4 py-3 shadow-[0_0_24px_rgba(251,191,36,0.28)] backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-xs font-black uppercase tracking-wider text-amber-300">
                  {TUTORIAL_STEPS[tutorialStep].title}
                </p>
                <p className="mt-1 text-xs leading-snug text-zinc-200">
                  {TUTORIAL_STEPS[tutorialStep].desc}
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                {tutorialStep < TUTORIAL_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setTutorialStep((s) => s + 1)}
                    className="rounded-lg bg-amber-400 px-2.5 py-1 font-display text-[10px] font-black uppercase text-black hover:bg-amber-300"
                  >
                    Siguiente
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTutorialStep(-1)}
                    className="rounded-lg bg-emerald-400 px-2.5 py-1 font-display text-[10px] font-black uppercase text-black hover:bg-emerald-300"
                  >
                    Entendido
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTutorialStep(-1)}
                  className="rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1 text-[10px] font-bold text-zinc-400 hover:text-white"
                >
                  Omitir
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Controles Táctiles Horizontales (APK y Móvil Web):
            Cruceta izquierda; botón de Salto y 3 botones claros a la derecha (Ligero, Fuerte y K.O.) */}
        {!lastResult && showTouchControls && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex items-end justify-between px-4 sm:bottom-5 sm:px-8">
            {/* Cruceta Izquierda (Izquierda, Derecha y Guardia abajo) */}
            <div
              style={{
                transform: `translate(${controlsLayout.dpad.x}px, ${controlsLayout.dpad.y}px) scale(${controlsLayout.dpad.scale})`,
                transformOrigin: "bottom left",
              }}
              className="pointer-events-auto grid grid-cols-3 grid-rows-2 items-center justify-items-center gap-1.5 rounded-2xl border border-white/10 bg-black/45 p-2 backdrop-blur-sm touch-none"
            >
              <div />
              <Button
                type="button"
                variant="secondary"
                className={cn(
                  "h-12 w-12 rounded-xl border border-white/20 bg-zinc-900/80 p-0 active:scale-95 active:bg-cyan-500/30",
                  isPractice && tutorialStep === 1 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                )}
                aria-label="Saltar"
                {...holdProps("jump")}
              >
                <ArrowUp className="h-6 w-6 text-cyan-300" />
              </Button>
              <div />

              <Button
                type="button"
                variant="secondary"
                className={cn(
                  "h-13 w-13 rounded-xl border border-white/25 bg-zinc-900/85 p-0 active:scale-95 active:bg-white/25",
                  isPractice && tutorialStep === 0 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                )}
                aria-label="Mover izquierda"
                {...holdProps("left")}
              >
                <ArrowLeft className="h-7 w-7 text-white" />
              </Button>

              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-13 w-13 flex-col gap-0.5 rounded-xl border border-white/25 bg-zinc-900/85 p-0 text-[9px] font-bold active:scale-95 active:bg-cyan-500/25",
                  isPractice && tutorialStep === 2 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                )}
                aria-label="Bloquear"
                {...holdProps("block")}
              >
                <Shield className="h-4 w-4 text-cyan-300" />
                BLOQ
              </Button>

              <Button
                type="button"
                variant="secondary"
                className={cn(
                  "h-13 w-13 rounded-xl border border-white/25 bg-zinc-900/85 p-0 active:scale-95 active:bg-white/25",
                  isPractice && tutorialStep === 0 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                )}
                aria-label="Mover derecha"
                {...holdProps("right")}
              >
                <ArrowRight className="h-7 w-7 text-white" />
              </Button>
            </div>

            {/* Derecha: Botón de Salto y 3 botones claros (Ligero, Fuerte y K.O.) */}
            <div
              style={{
                transform: `translate(${controlsLayout.actions.x}px, ${controlsLayout.actions.y}px) scale(${controlsLayout.actions.scale})`,
                transformOrigin: "bottom right",
              }}
              className="pointer-events-auto flex flex-col items-end gap-2 touch-none"
            >
              <Button
                type="button"
                variant="secondary"
                className="h-12 w-24 gap-1 rounded-full border border-cyan-400/40 bg-zinc-900/85 px-3 text-xs font-bold text-cyan-200 backdrop-blur-sm active:scale-95"
                aria-label="Salto"
                {...holdProps("jump")}
              >
                <ArrowUp className="h-4 w-4 text-cyan-300" />
                Salto
              </Button>

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  className={cn(
                    "h-15 w-15 flex-col gap-0.5 rounded-full border border-white/30 bg-zinc-900/85 p-0 text-[11px] font-bold text-white backdrop-blur-sm active:scale-95",
                    isPractice && tutorialStep === 3 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                  )}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundManager.unlock();
                    triggerVirtualAttack("light");
                    if (isPractice && tutorialStep === 3) setTutorialStep(4);
                  }}
                >
                  <Swords className="h-5 w-5 text-cyan-300" />
                  Ligero
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  className={cn(
                    "h-15 w-15 flex-col gap-0.5 rounded-full border border-amber-400/50 bg-zinc-900/85 p-0 text-[11px] font-bold text-amber-200 backdrop-blur-sm active:scale-95",
                    isPractice && tutorialStep === 3 && "ring-4 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.9)]"
                  )}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundManager.unlock();
                    triggerVirtualAttack("heavy");
                    if (isPractice && tutorialStep === 3) setTutorialStep(4);
                  }}
                >
                  <Swords className="h-5 w-5 text-amber-400" />
                  Fuerte
                </Button>

                <Button
                  type="button"
                  variant="accent"
                  disabled={localEnergy < 50}
                  className={cn(
                    "h-16 w-16 flex-col gap-0.5 rounded-full border p-0 text-xs font-black tracking-wider shadow-lg active:scale-95 disabled:opacity-40",
                    localEnergy >= 50
                      ? "border-rose-300 bg-gradient-to-br from-[#FF1E42] to-[#F59E0B] text-white shadow-[0_0_22px_rgba(255,30,66,0.75)]"
                      : "border-white/20 bg-zinc-900 text-zinc-400",
                    isPractice && tutorialStep === 3 && "ring-4 ring-amber-400 animate-pulse"
                  )}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundManager.unlock();
                    triggerVirtualAttack("special");
                    if (isPractice && tutorialStep === 3) setTutorialStep(4);
                  }}
                >
                  <Zap className="h-5 w-5" />
                  K.O.
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Barra Inferior de Teclas (SOLO PC) */}
      <div className="hidden border-t border-white/10 bg-[#0A0E17]/95 py-2 text-center text-xs text-zinc-400 lg:block">
        <span className="font-semibold text-zinc-200">Controles: </span>
        <span className="font-mono text-[11px]">
          [A / D] o [← / →] Mover • [W / ↑] Saltar • [S / ↓] Bloquear • [J] Ligero • [K] Fuerte • [L] K.O. (50% energía)
        </span>
      </div>

      {/* Modal Permanente Post-Combate con Luchador Animado */}
      {lastResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-6">
          <div className="animate-xela-modal max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0A0E17] p-5 shadow-2xl sm:p-7">
            <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[200px_1fr]">
              {/* Lado izquierdo: Luchador del jugador con skin equipada y baile/saludo */}
              <div
                className="relative flex flex-col items-center justify-center rounded-2xl border bg-black/60 p-4"
                style={{
                  borderColor: `${getEquippedSkinForFighter(lastResult.playerFighterId, profile).accentColor}88`,
                  boxShadow: `0 0 28px ${getEquippedSkinForFighter(lastResult.playerFighterId, profile).auraColor}38`,
                }}
              >
                <FighterPreview
                  fighterId={lastResult.playerFighterId}
                  skin={getEquippedSkinForFighter(lastResult.playerFighterId, profile)}
                  alt={getCharacterById(lastResult.playerFighterId).name}
                  className={cn(
                    "h-32 w-32 sm:h-36 sm:w-36",
                    lastResult.won ? "animate-fighter-dance" : "animate-fighter-idle"
                  )}
                />
                <span
                  className="mt-2 font-display text-xs font-black uppercase tracking-wider"
                  style={{
                    color: getEquippedSkinForFighter(lastResult.playerFighterId, profile)
                      .accentColor,
                  }}
                >
                  {getCharacterById(lastResult.playerFighterId).name}
                </span>
                <span className="text-[10px] text-zinc-400 truncate max-w-full">
                  {getEquippedSkinForFighter(lastResult.playerFighterId, profile).name}
                </span>
              </div>

              {/* Lado derecho: Resultado, monedas, Rank y botones */}
              <div className="text-center sm:text-left">
                <Badge
                  variant={lastResult.won ? "accent" : "destructive"}
                  className="mb-2 px-3 py-1 text-xs uppercase tracking-widest"
                >
                  {lastResult.won ? "VICTORIA" : "DERROTA"}
                </Badge>

                <h2 className="font-display text-3xl font-black uppercase tracking-tight text-white sm:text-4xl">
                  {lastResult.won ? "¡GANASTE!" : "PERDISTE"}
                </h2>

                <p className="mt-1 text-sm text-zinc-400">
                  vs {lastResult.opponentName} • Marcador{" "}
                  <span className="font-mono font-bold text-white">
                    {lastResult.playerRoundsWon} - {lastResult.opponentRoundsWon}
                  </span>{" "}
                  • {lastResult.durationSeconds}s
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-zinc-950 p-3 text-center text-sm">
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Rank
                    </span>
                    <span
                      className={cn(
                        "font-mono text-base font-bold sm:text-lg",
                        lastResult.pointsDelta >= 0
                          ? "text-emerald-400"
                          : "text-red-400"
                      )}
                    >
                      {lastResult.pointsDelta >= 0
                        ? `+${lastResult.pointsDelta}`
                        : lastResult.pointsDelta}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Monedas
                    </span>
                    <span className="font-mono text-base font-bold text-amber-400 sm:text-lg">
                      +{lastResult.coinsEarned}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Vida
                    </span>
                    <span className="font-mono text-base font-bold text-white sm:text-lg">
                      {lastResult.remainingHp} HP
                    </span>
                  </div>
                </div>

                {lastResult.newlyUnlockedFighters.length > 0 && (
                  <div className="mt-3 rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-2.5 text-xs text-cyan-200">
                    <p className="font-bold uppercase tracking-wider">
                      ¡Nuevo luchador desbloqueado!
                    </p>
                    <p className="mt-0.5">
                      {lastResult.newlyUnlockedFighters
                        .map((id) => getCharacterById(id).name)
                        .join(", ")}
                    </p>
                  </div>
                )}

                {savingStats && (
                  <p className="mt-2 text-xs text-zinc-500">
                    Guardando progreso en Firestore...
                  </p>
                )}

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    className="h-11 flex-1 text-sm"
                    variant="accent"
                    onClick={handleRematch}
                  >
                    <RotateCcw className="mr-1.5 h-4 w-4" />
                    {mode === "multiplayer" ? "Volver a la Sala" : "Revancha"}
                  </Button>
                  <Button
                    className="h-11 flex-1 text-sm"
                    variant="outline"
                    onClick={handleExitArena}
                  >
                    <Trophy className="mr-1.5 h-4 w-4" />
                    {mode === "multiplayer" && role === "host"
                      ? "Cerrar Sala"
                      : "Volver al Menú"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
