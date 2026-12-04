"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Gift,
  Trophy,
  Snowflake,
  Play,
  RotateCcw,
  Coins,
  Flag,
} from "lucide-react";
import type { UserProfile } from "@/types";
import { CHARACTERS, isCharacterUnlocked } from "@/constants/characters";
import { getEquippedSkinForFighter, type FighterSkin } from "@/lib/skins";
import {
  getNextGiftUnlockCost,
  getWinterRunnerProgress,
  MAX_DAILY_WINTER_RUNS,
  MAX_GIFTS_PER_RUN,
} from "@/lib/winterRunnerRewards";
import {
  completeWinterRunnerMatch,
  unlockWinterRunnerGifts,
} from "@/lib/firestore";
import { FighterPreview } from "@/components/fighters/FighterPreview";
import { GiftBurstScreen } from "@/components/event/GiftBurstScreen";
import { soundManager } from "@/game/SoundManager";
import { cn } from "@/lib/utils";

interface WinterRunnerModalProps {
  open: boolean;
  onClose: () => void;
  uid: string | undefined;
  profile: UserProfile | null;
  initialFighterId: string;
  onProfileUpdated: (updated: UserProfile) => void;
}

type RunnerPhase = "select" | "playing" | "giftBurst" | "result";

type LaneIndex = -1 | 0 | 1;

type EntityKind = "tree" | "rock" | "house" | "cabinArch" | "giftBox";

interface PerspectiveEntity {
  id: number;
  kind: EntityKind;
  lane: LaneIndex;
  /** z = 1.0 en el horizonte, 0.0 en la línea del jugador */
  z: number;
  collected?: boolean;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  r: number;
}

const OBSTACLE_SIZE_BOOST = 1.38;

function drawArticulatedRunner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  jumpHeight: number,
  sliding: boolean,
  runPhase: number,
  skin: FighterSkin,
  fighterId: string
) {
  const isGreenFestive = fighterId === "echo";
  const hatColor = isGreenFestive ? "#059669" : "#DC2626";
  const primary = skin.rarity === "base" ? "#1E293B" : skin.primaryColor;
  const secondary = "#0F172A";
  const accent = skin.accentColor;

  ctx.save();
  const shadowScale = Math.max(0.42, 1 - jumpHeight / 140);
  ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
  ctx.beginPath();
  ctx.ellipse(
    cx,
    groundY + 4,
    (sliding ? 30 : 23) * shadowScale,
    7.5 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const baseY = groundY - jumpHeight;
  ctx.translate(cx, baseY);

  if (sliding) {
    ctx.translate(0, -14);
    ctx.rotate(-0.68);
  }

  if (skin.rarity !== "base") {
    ctx.save();
    ctx.strokeStyle = skin.auraColor;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -36, 26, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const airborne = jumpHeight > 4;
  const stride = sliding ? 0.15 : Math.sin(runPhase);
  const legSwing = airborne ? 0.65 : stride * 0.82;
  const armSwing = airborne ? -0.78 : -stride * 0.78;
  const bob = sliding ? 0 : airborne ? -2 : Math.abs(Math.cos(runPhase)) * -2.5;

  const drawSegment = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    fill: string,
    stroke: string
  ) => {
    ctx.lineCap = "round";
    ctx.lineWidth = width + 2.4;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.lineWidth = width;
    ctx.strokeStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  const drawJointedLeg = (
    hipX: number,
    hipY: number,
    thighAngle: number,
    kneeFlex: number,
    tint: string
  ) => {
    const thighLen = 14;
    const shinLen = 13;
    const kneeX = hipX + Math.sin(thighAngle) * thighLen;
    const kneeY = hipY + Math.cos(thighAngle) * thighLen;
    const shinAngle = thighAngle - kneeFlex;
    const footX = kneeX + Math.sin(shinAngle) * shinLen;
    const footY = kneeY + Math.cos(shinAngle) * shinLen;

    drawSegment(hipX, hipY, kneeX, kneeY, 7.2, tint, accent);
    drawSegment(kneeX, kneeY, footX, footY, 6.2, secondary, accent);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(footX + 2.5, footY + 1, 5.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawJointedArm = (
    shX: number,
    shY: number,
    upperAngle: number,
    elbowBend: number,
    tint: string
  ) => {
    const upperLen = 11.5;
    const foreLen = 10.5;
    const elbowX = shX + Math.sin(upperAngle) * upperLen;
    const elbowY = shY + Math.cos(upperAngle) * upperLen;
    const foreAngle = upperAngle + elbowBend;
    const handX = elbowX + Math.sin(foreAngle) * foreLen;
    const handY = elbowY + Math.cos(foreAngle) * foreLen;

    drawSegment(shX, shY, elbowX, elbowY, 5.8, tint, accent);
    drawSegment(elbowX, elbowY, handX, handY, 5.2, secondary, accent);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(handX, handY, 3.8, 0, Math.PI * 2);
    ctx.fill();
  };

  drawJointedLeg(
    -5.5,
    -25 + bob,
    -legSwing,
    airborne ? 0.55 : Math.max(0.18, -stride * 0.65),
    primary
  );
  drawJointedArm(-11, -46 + bob, -armSwing, 0.52, primary);

  const scarfWave = Math.sin(runPhase * 1.4) * 4;
  ctx.strokeStyle = skin.isWinterExclusive
    ? skin.accessory === "frostCrown"
      ? "#0EA5E9"
      : hatColor
    : accent;
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, -49 + bob);
  ctx.quadraticCurveTo(-19, -51 + bob + scarfWave, -28, -44 + bob - scarfWave);
  ctx.stroke();

  drawJointedLeg(
    5.5,
    -25 + bob,
    legSwing,
    airborne ? 0.65 : Math.max(0.18, stride * 0.65),
    primary
  );

  ctx.fillStyle = primary;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12.5, -49 + bob);
  ctx.lineTo(12.5, -49 + bob);
  ctx.lineTo(9, -24 + bob);
  ctx.lineTo(-9, -24 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(-11.5, -47 + bob, 4.3, 0, Math.PI * 2);
  ctx.arc(11.5, -47 + bob, 4.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -43 + bob);
  ctx.lineTo(4.5, -37 + bob);
  ctx.lineTo(0, -31 + bob);
  ctx.lineTo(-4.5, -37 + bob);
  ctx.closePath();
  ctx.fill();

  if (skin.isWinterExclusive) {
    ctx.fillStyle = skin.accessory === "frostCrown" ? "#0EA5E9" : hatColor;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-10.5, -52 + bob, 21, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(0, -61 + bob);
  ctx.fillStyle = primary;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-9.5, -9.5, 19, 18, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(-6.5, -3.5, 13, 4.5, 2);
  ctx.fill();

  if (skin.accessory === "santaHat") {
    ctx.fillStyle = hatColor;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(-2, -26, 7, -23);
    ctx.lineTo(10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 5, 2.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -23, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.accessory === "frostCrown") {
    ctx.fillStyle = "#A5F3FC";
    ctx.strokeStyle = "#0284C7";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.lineTo(-7, -19);
    ctx.lineTo(-2, -13);
    ctx.lineTo(0, -21);
    ctx.lineTo(2, -13);
    ctx.lineTo(7, -19);
    ctx.lineTo(9, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.accessory === "goldHalo") {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -15, 11.5, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  drawJointedArm(11, -46 + bob, armSwing, 0.55, primary);

  ctx.restore();
}

export function WinterRunnerModal({
  open,
  onClose,
  uid,
  profile,
  initialFighterId,
  onProfileUpdated,
}: WinterRunnerModalProps) {
  const [phase, setPhase] = useState<RunnerPhase>("select");
  const [fighterId, setFighterId] = useState(initialFighterId);
  const [hudDistance, setHudDistance] = useState(0);
  const [hudBoxes, setHudBoxes] = useState(0);
  const [giftToast, setGiftToast] = useState<{ count: number; key: number } | null>(
    null
  );
  const [showStartNotice, setShowStartNotice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runSummary, setRunSummary] = useState<{
    distance: number;
    obstaclesCleared: number;
    rankPointsEarned: number;
    wasRewardedRun: boolean;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actionRef = useRef<{
    moveLeft: () => void;
    moveRight: () => void;
    jump: () => void;
    slide: () => void;
    finishEarly: () => void;
  } | null>(null);

  const progress = getWinterRunnerProgress(profile);
  const canEarnBoxes = progress.dailyRewardRuns < MAX_DAILY_WINTER_RUNS;
  const nextUnlockCost = getNextGiftUnlockCost(progress.unlockCount);
  const wins = profile?.wins ?? 0;
  const unlockedFighters = profile?.unlockedFighters ?? [];
  const activeSkin = getEquippedSkinForFighter(fighterId, profile);

  // Refs para evitar que re-renders del padre (p. ej. timers en Dashboard) reinicien el loop
  const uidRef = useRef(uid);
  uidRef.current = uid;
  const canEarnBoxesRef = useRef(canEarnBoxes);
  canEarnBoxesRef.current = canEarnBoxes;
  const activeSkinRef = useRef(activeSkin);
  activeSkinRef.current = activeSkin;
  const onProfileUpdatedRef = useRef(onProfileUpdated);
  onProfileUpdatedRef.current = onProfileUpdated;

  useEffect(() => {
    if (!open) {
      soundManager.exitWinterRunnerAudio();
      setPhase("select");
      setRunSummary(null);
      setGiftToast(null);
      setShowStartNotice(false);
      return;
    }

    soundManager.enterWinterRunnerAudio();
    return () => {
      soundManager.exitWinterRunnerAudio();
    };
  }, [open]);

  useEffect(() => {
    if (!giftToast) return;
    const t = setTimeout(() => setGiftToast(null), 1100);
    return () => clearTimeout(t);
  }, [giftToast]);

  useEffect(() => {
    if (!open || phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!ctxAvailable(canvas)) return;
    const ctx = canvas!.getContext("2d")!;

    const W = 960;
    const H = 420;
    const HORIZON_Y = 82;
    const PLAYER_GROUND_Y = 366;
    const PLAYER_Z = 0.14;

    // Velocidad inicial normal/cómoda, estable al inicio y escalando cada 15s (estilo Dino)
    const BASE_SPEED_Z = 0.56;
    const SPEED_STEP_INTERVAL_SEC = 15;
    const SPEED_STEP_INCREMENT = 0.11;
    const MAX_SPEED_Z = 1.22;

    let rafId = 0;
    let lastTs = performance.now();
    let ended = false;
    let elapsedSec = 0;
    let maxDistanceReached = 0;
    let startNoticeDismissed = false;

    setShowStartNotice(true);
    setHudDistance(0);
    setHudBoxes(0);

    const player = {
      targetLane: 0 as LaneIndex,
      lanePos: 0,
      jumpY: 0,
      vy: 0,
      slidingMs: 0,
      isGrounded: true,
      runPhase: 0,
    };

    let speedZ = BASE_SPEED_Z;
    let distance = 0;
    let obstaclesCleared = 0;
    let boxesCaught = 0;
    let boxesSpawned = 0;
    let spawnTimer = 0.35;
    let nextId = 1;
    let lastSafeLane: LaneIndex = 0;
    let trackScroll = 0;

    const entities: PerspectiveEntity[] = [];
    const popups: FloatingPopup[] = [];
    const sparks: SparkParticle[] = [];

    const snowflakes = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 53) % W,
      y: (i * 37) % H,
      r: 1.5 + (i % 3) * 0.9,
      vy: 38 + (i % 5) * 15,
      drift: ((i % 3) - 1) * 15,
    }));

    const moveLeft = () => {
      soundManager.unlock();
      if (ended) return;
      if (player.targetLane > -1) {
        player.targetLane = (player.targetLane - 1) as LaneIndex;
      }
    };

    const moveRight = () => {
      soundManager.unlock();
      if (ended) return;
      if (player.targetLane < 1) {
        player.targetLane = (player.targetLane + 1) as LaneIndex;
      }
    };

    const triggerJump = () => {
      soundManager.unlock();
      if (player.isGrounded && !ended) {
        player.vy = 590;
        player.isGrounded = false;
        player.slidingMs = 0;
      }
    };

    const triggerSlide = () => {
      soundManager.unlock();
      if (!ended) {
        player.slidingMs = 640;
        if (!player.isGrounded) {
          player.vy = Math.min(player.vy, -460);
        }
      }
    };

    const finishRun = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(rafId);
      setShowStartNotice(false);

      const finalDist = Math.max(1, maxDistanceReached, Math.round(distance));
      const finalCleared = obstaclesCleared;
      const finalBoxes = boxesCaught;
      const fallbackRank = Math.max(
        5,
        Math.min(150, Math.round(finalDist / 30 + finalCleared * 2 + finalBoxes * 2))
      );

      const currentUid = uidRef.current;
      if (currentUid) {
        setSaving(true);
        completeWinterRunnerMatch({
          uid: currentUid,
          distance: finalDist,
          obstaclesCleared: finalCleared,
          boxesCaught: finalBoxes,
        })
          .then((res) => {
            onProfileUpdatedRef.current(res.updatedProfile);
            setRunSummary({
              distance: finalDist,
              obstaclesCleared: finalCleared,
              rankPointsEarned: res.rankPointsEarned,
              wasRewardedRun: res.wasRewardedRun,
            });
            if (res.totalPendingGifts > 0) {
              setPhase("giftBurst");
            } else {
              setPhase("result");
            }
          })
          .catch(() => {
            setRunSummary({
              distance: finalDist,
              obstaclesCleared: finalCleared,
              rankPointsEarned: fallbackRank,
              wasRewardedRun: false,
            });
            setPhase("result");
          })
          .finally(() => setSaving(false));
      } else {
        setRunSummary({
          distance: finalDist,
          obstaclesCleared: finalCleared,
          rankPointsEarned: fallbackRank,
          wasRewardedRun: false,
        });
        setPhase("result");
      }
    };

    actionRef.current = {
      moveLeft,
      moveRight,
      jump: triggerJump,
      slide: triggerSlide,
      finishEarly: finishRun,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        moveLeft();
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        moveRight();
      } else if (
        e.code === "Space" ||
        e.code === "ArrowUp" ||
        e.code === "KeyW"
      ) {
        e.preventDefault();
        triggerJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        triggerSlide();
      }
    };

    let touchStartX = 0;
    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 22) {
        if (dx < 0) moveLeft();
        else moveRight();
      } else if (Math.abs(dy) > 22) {
        if (dy < 0) triggerJump();
        else triggerSlide();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    canvas?.addEventListener("touchstart", onTouchStart, { passive: true });
    canvas?.addEventListener("touchend", onTouchEnd, { passive: true });

    const project = (lane: number, z: number) => {
      const depth = Math.max(0, 1 - z);
      const y =
        HORIZON_Y + Math.pow(depth, 1.32) * (PLAYER_GROUND_Y - HORIZON_Y + 26);
      const halfRoadW = 34 + Math.pow(depth, 1.22) * 320;
      const x = W / 2 + lane * (halfRoadW * 0.63);
      const scale = 0.24 + Math.pow(depth, 1.18) * 1.02;
      return { x, y, scale, halfRoadW };
    };

    const canPlaceObstacleAt = (lane: LaneIndex, z: number): boolean => {
      const blockedLanes = new Set<LaneIndex>();
      for (const e of entities) {
        if (e.kind !== "giftBox" && Math.abs(e.z - z) < 0.28) {
          blockedLanes.add(e.lane);
        }
      }
      if (blockedLanes.has(lane)) return false;
      return blockedLanes.size < 2;
    };

    const pickObstacleKind = (allowJumpOrSlide: boolean): EntityKind => {
      const pool: EntityKind[] = allowJumpOrSlide
        ? ["tree", "rock", "house", "cabinArch"]
        : ["tree", "house", "rock"];
      return pool[Math.floor(Math.random() * pool.length)] ?? "tree";
    };

    const spawnStaggeredWave = () => {
      const allLanes: LaneIndex[] = [-1, 0, 1];
      const adjacentSafe = allLanes.filter(
        (l) => Math.abs(l - lastSafeLane) <= 1
      );
      const nextSafeLane =
        adjacentSafe[Math.floor(Math.random() * adjacentSafe.length)] ?? 0;
      const otherLanes = allLanes.filter((l) => l !== nextSafeLane);

      const roll = Math.random();
      const allowMoreGifts =
        canEarnBoxesRef.current && boxesSpawned < MAX_GIFTS_PER_RUN;

      if (roll < 0.44) {
        const laneA = otherLanes[0];
        const laneB = otherLanes[1];
        if (canPlaceObstacleAt(laneA, 1.0)) {
          entities.push({
            id: nextId++,
            kind: pickObstacleKind(true),
            lane: laneA,
            z: 1.0,
          });
        }
        if (canPlaceObstacleAt(laneB, 1.14)) {
          entities.push({
            id: nextId++,
            kind: pickObstacleKind(true),
            lane: laneB,
            z: 1.14,
          });
        }
        if (allowMoreGifts && Math.random() < 0.9) {
          entities.push({
            id: nextId++,
            kind: "giftBox",
            lane: nextSafeLane,
            z: 1.05,
          });
          boxesSpawned += 1;
        }
      } else if (roll < 0.78) {
        const blockLane =
          otherLanes[Math.floor(Math.random() * otherLanes.length)] ?? 0;
        if (canPlaceObstacleAt(blockLane, 1.0)) {
          entities.push({
            id: nextId++,
            kind: pickObstacleKind(false),
            lane: blockLane,
            z: 1.0,
          });
        }
        if (allowMoreGifts) {
          const secondGiftLane =
            otherLanes.find((l) => l !== blockLane) ?? nextSafeLane;
          entities.push({
            id: nextId++,
            kind: "giftBox",
            lane: nextSafeLane,
            z: 1.0,
          });
          boxesSpawned += 1;
          if (boxesSpawned < MAX_GIFTS_PER_RUN && Math.random() < 0.8) {
            entities.push({
              id: nextId++,
              kind: "giftBox",
              lane: secondGiftLane,
              z: 1.18,
            });
            boxesSpawned += 1;
          }
        }
      } else {
        const lateralLane =
          otherLanes[Math.floor(Math.random() * otherLanes.length)] ?? -1;
        if (canPlaceObstacleAt(lateralLane, 1.0)) {
          entities.push({
            id: nextId++,
            kind: Math.random() < 0.5 ? "tree" : "house",
            lane: lateralLane,
            z: 1.0,
          });
        }
        if (canPlaceObstacleAt(nextSafeLane, 1.16)) {
          entities.push({
            id: nextId++,
            kind: Math.random() < 0.55 ? "rock" : "cabinArch",
            lane: nextSafeLane,
            z: 1.16,
          });
        }
        if (allowMoreGifts) {
          const openGiftLane =
            otherLanes.find((l) => l !== lateralLane) ?? nextSafeLane;
          entities.push({
            id: nextId++,
            kind: "giftBox",
            lane: openGiftLane,
            z: 1.04,
          });
          boxesSpawned += 1;
        }
      }

      lastSafeLane = nextSafeLane;
    };

    // Oleada inicial para ver obstáculos y regalos desde el arranque
    spawnStaggeredWave();

    const drawEntity = (
      ctx2d: CanvasRenderingContext2D,
      ent: PerspectiveEntity
    ) => {
      const p = project(ent.lane, ent.z);
      const isGift = ent.kind === "giftBox";
      const s = isGift ? p.scale * 1.12 : p.scale * OBSTACLE_SIZE_BOOST;

      if (isGift) {
        const size = 40 * s;
        const bob = Math.sin(elapsedSec * 5 + ent.id) * 4 * s;
        const yTop = p.y - size - 10 * s + bob;

        ctx2d.fillStyle = "rgba(250, 204, 21, 0.32)";
        ctx2d.beginPath();
        ctx2d.arc(p.x, yTop + size / 2, size * 0.78, 0, Math.PI * 2);
        ctx2d.fill();

        ctx2d.fillStyle = "#E11D48";
        ctx2d.beginPath();
        ctx2d.roundRect(p.x - size / 2, yTop, size, size, 4 * s);
        ctx2d.fill();
        ctx2d.strokeStyle = "#FACC15";
        ctx2d.lineWidth = Math.max(1.5, 2.8 * s);
        ctx2d.stroke();

        ctx2d.fillStyle = "#FACC15";
        ctx2d.fillRect(p.x - 3.2 * s, yTop, 6.4 * s, size);
        ctx2d.fillRect(p.x - size / 2, yTop + size / 2 - 3.2 * s, size, 6.4 * s);

        ctx2d.beginPath();
        ctx2d.ellipse(p.x - 5 * s, yTop - 2 * s, 5 * s, 3 * s, -0.3, 0, Math.PI * 2);
        ctx2d.ellipse(p.x + 5 * s, yTop - 2 * s, 5 * s, 3 * s, 0.3, 0, Math.PI * 2);
        ctx2d.fill();
        return;
      }

      ctx2d.fillStyle = "rgba(2, 6, 23, 0.48)";
      ctx2d.beginPath();
      ctx2d.ellipse(p.x, p.y + 3 * s, 34 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx2d.fill();

      if (ent.kind === "tree") {
        const trunkW = 14 * s;
        const trunkH = 19 * s;
        ctx2d.fillStyle = "#78350F";
        ctx2d.fillRect(p.x - trunkW / 2, p.y - trunkH, trunkW, trunkH);

        const tiers = [
          { yBase: p.y - 14 * s, w: 68 * s, h: 36 * s },
          { yBase: p.y - 36 * s, w: 56 * s, h: 32 * s },
          { yBase: p.y - 56 * s, w: 40 * s, h: 30 * s },
        ];
        for (const t of tiers) {
          ctx2d.fillStyle = "#065F46";
          ctx2d.beginPath();
          ctx2d.moveTo(p.x - t.w / 2, t.yBase);
          ctx2d.lineTo(p.x, t.yBase - t.h);
          ctx2d.lineTo(p.x + t.w / 2, t.yBase);
          ctx2d.closePath();
          ctx2d.fill();

          ctx2d.fillStyle = "#F8FAFC";
          ctx2d.beginPath();
          ctx2d.moveTo(p.x - t.w * 0.28, t.yBase - t.h * 0.45);
          ctx2d.lineTo(p.x, t.yBase - t.h);
          ctx2d.lineTo(p.x + t.w * 0.28, t.yBase - t.h * 0.45);
          ctx2d.lineTo(p.x + t.w * 0.1, t.yBase - t.h * 0.35);
          ctx2d.lineTo(p.x - t.w * 0.1, t.yBase - t.h * 0.35);
          ctx2d.closePath();
          ctx2d.fill();
        }

        const bulbs = [
          { dx: -11 * s, dy: -27 * s, c: "#F43F5E" },
          { dx: 12 * s, dy: -23 * s, c: "#FACC15" },
          { dx: -6 * s, dy: -48 * s, c: "#38BDF8" },
          { dx: 7 * s, dy: -44 * s, c: "#F43F5E" },
        ];
        for (const b of bulbs) {
          ctx2d.fillStyle = b.c;
          ctx2d.beginPath();
          ctx2d.arc(p.x + b.dx, p.y + b.dy, 3.2 * s, 0, Math.PI * 2);
          ctx2d.fill();
        }
      } else if (ent.kind === "rock") {
        const w = 70 * s;
        const h = 34 * s;
        ctx2d.fillStyle = "#475569";
        ctx2d.strokeStyle = "#1E293B";
        ctx2d.lineWidth = Math.max(1.4, 2.2 * s);
        ctx2d.beginPath();
        ctx2d.moveTo(p.x - w * 0.5, p.y);
        ctx2d.lineTo(p.x - w * 0.36, p.y - h * 0.78);
        ctx2d.lineTo(p.x - w * 0.08, p.y - h);
        ctx2d.lineTo(p.x + w * 0.24, p.y - h * 0.85);
        ctx2d.lineTo(p.x + w * 0.5, p.y);
        ctx2d.closePath();
        ctx2d.fill();
        ctx2d.stroke();

        ctx2d.fillStyle = "#334155";
        ctx2d.beginPath();
        ctx2d.moveTo(p.x, p.y);
        ctx2d.lineTo(p.x - w * 0.08, p.y - h);
        ctx2d.lineTo(p.x + w * 0.24, p.y - h * 0.85);
        ctx2d.lineTo(p.x + w * 0.5, p.y);
        ctx2d.closePath();
        ctx2d.fill();

        ctx2d.fillStyle = "#F1F5F9";
        ctx2d.beginPath();
        ctx2d.moveTo(p.x - w * 0.32, p.y - h * 0.64);
        ctx2d.lineTo(p.x - w * 0.08, p.y - h);
        ctx2d.lineTo(p.x + w * 0.24, p.y - h * 0.85);
        ctx2d.lineTo(p.x + w * 0.3, p.y - h * 0.56);
        ctx2d.quadraticCurveTo(p.x, p.y - h * 0.45, p.x - w * 0.32, p.y - h * 0.64);
        ctx2d.fill();
      } else if (ent.kind === "house") {
        const w = 72 * s;
        const bodyH = 48 * s;
        const roofH = 29 * s;

        ctx2d.fillStyle = "#7C2D12";
        ctx2d.fillRect(p.x + w * 0.16, p.y - bodyH - roofH * 0.9, 10 * s, 20 * s);
        ctx2d.fillStyle = "#FFFFFF";
        ctx2d.fillRect(p.x + w * 0.14, p.y - bodyH - roofH * 0.92, 14 * s, 4 * s);

        ctx2d.fillStyle = "#92400E";
        ctx2d.strokeStyle = "#451A03";
        ctx2d.lineWidth = Math.max(1.4, 2.2 * s);
        ctx2d.fillRect(p.x - w / 2, p.y - bodyH, w, bodyH);
        ctx2d.strokeRect(p.x - w / 2, p.y - bodyH, w, bodyH);

        ctx2d.fillStyle = "#451A03";
        ctx2d.fillRect(p.x - 16 * s, p.y - 26 * s, 14 * s, 26 * s);

        ctx2d.fillStyle = "#FDE047";
        ctx2d.fillRect(p.x + 5 * s, p.y - 31 * s, 16 * s, 14 * s);
        ctx2d.strokeStyle = "#78350F";
        ctx2d.lineWidth = Math.max(1, 1.5 * s);
        ctx2d.strokeRect(p.x + 5 * s, p.y - 31 * s, 16 * s, 14 * s);

        ctx2d.fillStyle = "#B91C1C";
        ctx2d.beginPath();
        ctx2d.moveTo(p.x - w * 0.6, p.y - bodyH);
        ctx2d.lineTo(p.x, p.y - bodyH - roofH);
        ctx2d.lineTo(p.x + w * 0.6, p.y - bodyH);
        ctx2d.closePath();
        ctx2d.fill();

        ctx2d.fillStyle = "#F8FAFC";
        ctx2d.beginPath();
        ctx2d.moveTo(p.x - w * 0.6, p.y - bodyH);
        ctx2d.lineTo(p.x, p.y - bodyH - roofH);
        ctx2d.lineTo(p.x + w * 0.6, p.y - bodyH);
        ctx2d.lineTo(p.x + w * 0.48, p.y - bodyH + 6 * s);
        ctx2d.lineTo(p.x, p.y - bodyH - roofH + 10 * s);
        ctx2d.lineTo(p.x - w * 0.48, p.y - bodyH + 6 * s);
        ctx2d.closePath();
        ctx2d.fill();
      } else {
        const w = 80 * s;
        const beamH = 26 * s;
        const yTop = p.y - 72 * s;

        ctx2d.fillStyle = "#78350F";
        ctx2d.fillRect(p.x - w / 2, yTop + beamH, 7.5 * s, 46 * s);
        ctx2d.fillRect(p.x + w / 2 - 7.5 * s, yTop + beamH, 7.5 * s, 46 * s);

        ctx2d.fillStyle = "#92400E";
        ctx2d.strokeStyle = "#F8FAFC";
        ctx2d.lineWidth = Math.max(1.4, 2.2 * s);
        ctx2d.fillRect(p.x - w / 2, yTop, w, beamH);
        ctx2d.strokeRect(p.x - w / 2, yTop, w, beamH);

        ctx2d.fillStyle = "#F8FAFC";
        ctx2d.fillRect(p.x - w / 2 - 2 * s, yTop - 3 * s, w + 4 * s, 8 * s);

        ctx2d.strokeStyle = "#10B981";
        ctx2d.lineWidth = Math.max(2, 4 * s);
        ctx2d.beginPath();
        ctx2d.moveTo(p.x - w * 0.42, yTop + beamH);
        ctx2d.quadraticCurveTo(p.x, yTop + beamH + 8 * s, p.x + w * 0.42, yTop + beamH);
        ctx2d.stroke();
      }
    };

    const loop = (ts: number) => {
      if (ended) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsedSec += dt;

      if (!startNoticeDismissed && elapsedSec > 1.5) {
        startNoticeDismissed = true;
        setShowStartNotice(false);
      }

      // Escalón de velocidad cada 15 segundos, similar al dinosaurio de Google
      const speedSteps = Math.floor(elapsedSec / SPEED_STEP_INTERVAL_SEC);
      speedZ = Math.min(
        MAX_SPEED_Z,
        BASE_SPEED_Z + speedSteps * SPEED_STEP_INCREMENT
      );

      distance += speedZ * dt * 62;
      const roundedDist = Math.round(distance);
      if (roundedDist > maxDistanceReached) {
        maxDistanceReached = roundedDist;
        setHudDistance(maxDistanceReached);
      }

      trackScroll = (trackScroll + speedZ * dt * 2.5) % 1;
      player.runPhase += dt * (11 + speedZ * 6);
      player.lanePos += (player.targetLane - player.lanePos) * Math.min(1, dt * 16);

      if (player.slidingMs > 0) {
        player.slidingMs = Math.max(0, player.slidingMs - dt * 1000);
      }

      if (!player.isGrounded) {
        player.vy -= 1520 * dt;
        player.jumpY += player.vy * dt;
        if (player.jumpY <= 0) {
          player.jumpY = 0;
          player.vy = 0;
          player.isGrounded = true;
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = Math.max(0.62, 1.12 - (speedZ - BASE_SPEED_Z) * 0.62);
        spawnStaggeredWave();
      }

      let reachedMaxGifts = false;

      for (let i = entities.length - 1; i >= 0; i--) {
        const ent = entities[i];
        ent.z -= speedZ * dt;

        if (!ent.collected && ent.z <= PLAYER_Z + 0.065 && ent.z >= PLAYER_Z - 0.085) {
          const sameLane = Math.abs(player.lanePos - ent.lane) < 0.52;
          if (sameLane) {
            if (ent.kind === "giftBox") {
              ent.collected = true;
              if (boxesCaught < MAX_GIFTS_PER_RUN) {
                boxesCaught += 1;
                setHudBoxes(boxesCaught);
                setGiftToast({ count: boxesCaught, key: Date.now() + boxesCaught });

                const p = project(ent.lane, ent.z);
                popups.push({
                  x: p.x,
                  y: p.y - 56,
                  text: "+1 REGALO",
                  life: 0.9,
                  maxLife: 0.9,
                });
                for (let k = 0; k < 10; k++) {
                  const ang = (k / 10) * Math.PI * 2;
                  sparks.push({
                    x: p.x,
                    y: p.y - 26,
                    vx: Math.cos(ang) * (65 + (k % 3) * 30),
                    vy: Math.sin(ang) * (65 + (k % 3) * 30) - 20,
                    life: 0.55,
                    color: k % 2 === 0 ? "#FACC15" : "#38BDF8",
                    r: 3 + (k % 2),
                  });
                }

                if (boxesCaught >= MAX_GIFTS_PER_RUN) {
                  reachedMaxGifts = true;
                }
              }
              entities.splice(i, 1);
              continue;
            } else if (ent.kind === "rock" && player.jumpY > 24) {
              // Saltó sobre la roca
            } else if (ent.kind === "cabinArch" && player.slidingMs > 0) {
              // Se deslizó bajo la estructura
            } else {
              finishRun();
              return;
            }
          }
        }

        if (ent.z < -0.09) {
          if (ent.kind !== "giftBox") obstaclesCleared += 1;
          entities.splice(i, 1);
        }
      }

      if (reachedMaxGifts) {
        finishRun();
        return;
      }

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#030712");
      sky.addColorStop(0.38, "#0A1B3B");
      sky.addColorStop(1, "#132E57");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const aurora = ctx.createLinearGradient(0, 12, W, 78);
      aurora.addColorStop(0, "rgba(16, 185, 129, 0.08)");
      aurora.addColorStop(0.5, "rgba(56, 189, 248, 0.16)");
      aurora.addColorStop(1, "rgba(168, 85, 247, 0.08)");
      ctx.fillStyle = aurora;
      ctx.fillRect(0, 0, W, HORIZON_Y);

      ctx.fillStyle = "rgba(224, 242, 254, 0.24)";
      ctx.beginPath();
      ctx.arc(W - 110, 44, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0B162C";
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y);
      ctx.lineTo(140, 34);
      ctx.lineTo(300, HORIZON_Y);
      ctx.lineTo(480, 26);
      ctx.lineTo(660, HORIZON_Y);
      ctx.lineTo(820, 38);
      ctx.lineTo(W, HORIZON_Y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#0D1E3A";
      ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

      const topRoad = project(0, 1);
      const botRoad = project(0, -0.06);
      const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
      roadGrad.addColorStop(0, "#0F172A");
      roadGrad.addColorStop(1, "#1E293B");
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(W / 2 - topRoad.halfRoadW, HORIZON_Y);
      ctx.lineTo(W / 2 + topRoad.halfRoadW, HORIZON_Y);
      ctx.lineTo(W / 2 + botRoad.halfRoadW, H);
      ctx.lineTo(W / 2 - botRoad.halfRoadW, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1.5;
      for (let step = 0; step < 8; step++) {
        const zBand = ((step / 8) - trackScroll * 0.125 + 1) % 1;
        const pBand = project(0, zBand);
        ctx.beginPath();
        ctx.moveTo(W / 2 - pBand.halfRoadW, pBand.y);
        ctx.lineTo(W / 2 + pBand.halfRoadW, pBand.y);
        ctx.stroke();
      }

      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - topRoad.halfRoadW, HORIZON_Y);
      ctx.lineTo(W / 2 - botRoad.halfRoadW, H);
      ctx.moveTo(W / 2 + topRoad.halfRoadW, HORIZON_Y);
      ctx.lineTo(W / 2 + botRoad.halfRoadW, H);
      ctx.stroke();

      ctx.strokeStyle = "rgba(125, 211, 252, 0.48)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([16, 14]);
      ctx.lineDashOffset = -trackScroll * 30;
      for (const div of [-0.315, 0.315]) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + div * topRoad.halfRoadW, HORIZON_Y);
        ctx.lineTo(W / 2 + div * botRoad.halfRoadW, H);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const side of [-1, 1]) {
        for (let step = 0; step < 5; step++) {
          const zPost = ((step / 5) - trackScroll * 0.2 + 1) % 1;
          const pPost = project(side * 1.75, zPost);
          const ph = 20 * pPost.scale;
          ctx.fillStyle = "#334155";
          ctx.fillRect(pPost.x - 2.2 * pPost.scale, pPost.y - ph, 4.4 * pPost.scale, ph);
          ctx.fillStyle = "#F8FAFC";
          ctx.beginPath();
          ctx.arc(pPost.x, pPost.y - ph, 3.8 * pPost.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = "rgba(255,255,255,0.78)";
      for (const s of snowflakes) {
        s.y += s.vy * dt;
        s.x = (s.x + s.drift * dt + W) % W;
        if (s.y > H) {
          s.y = -4;
          s.x = (s.x + 89) % W;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const sorted = [...entities].sort((a, b) => b.z - a.z);
      for (const ent of sorted) {
        if (ent.z <= PLAYER_Z || ent.z > 1) continue;
        drawEntity(ctx, ent);
      }

      const pProj = project(player.lanePos, PLAYER_Z);
      drawArticulatedRunner(
        ctx,
        pProj.x,
        pProj.y,
        player.jumpY,
        player.slidingMs > 0,
        player.runPhase,
        activeSkinRef.current,
        fighterId
      );

      for (const ent of sorted) {
        if (ent.z > PLAYER_Z) continue;
        drawEntity(ctx, ent);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.globalAlpha = Math.max(0, sp.life / 0.55);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life -= dt;
        pop.y -= 36 * dt;
        if (pop.life <= 0) {
          popups.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life / 0.35);
        ctx.font = "900 20px sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "#020617";
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = "#FACC15";
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      canvas?.removeEventListener("touchstart", onTouchStart);
      canvas?.removeEventListener("touchend", onTouchEnd);
    };
  }, [open, phase, fighterId]);

  if (!open) return null;

  const startNewRun = () => {
    soundManager.unlock();
    setHudDistance(0);
    setHudBoxes(0);
    setGiftToast(null);
    setRunSummary(null);
    setPhase("playing");
  };

  if (phase === "giftBurst") {
    return (
      <GiftBurstScreen
        pendingGiftsCount={Math.max(1, progress.pendingGifts)}
        unlockCost={nextUnlockCost}
        unlockStepNumber={progress.unlockCount + 1}
        userCoins={profile?.coins ?? 0}
        runSummary={runSummary}
        onUnlockGifts={async () => {
          if (!uid) {
            throw new Error("Debes iniciar sesión para reclamar tus regalos.");
          }
          const res = await unlockWinterRunnerGifts(uid);
          onProfileUpdated(res.updatedProfile);
          return res.rewards;
        }}
        onPlayAgain={startNewRun}
        onExit={onClose}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={cn(
        "fixed inset-0 z-[90] flex items-center justify-center bg-black/90 backdrop-blur-sm",
        phase === "playing" ? "p-0" : "p-2 sm:p-4"
      )}
      onClick={() => {
        if (phase !== "playing") onClose();
      }}
    >
      <div
        className={cn(
          "flex w-full flex-col border border-cyan-400/35 bg-[#070D1A] shadow-2xl",
          phase === "playing"
            ? "h-[100dvh] w-[100vw] max-w-none rounded-none overflow-hidden p-1.5 sm:p-2"
            : "max-w-5xl max-h-[95dvh] rounded-2xl overflow-y-auto p-3 sm:p-5"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Snowflake className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-300" />
            <h2 className="font-display text-xs sm:text-lg font-black uppercase tracking-wide text-white">
              Carrera Invernal
            </h2>
            <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              Premios hoy: {progress.dailyRewardRuns}/{MAX_DAILY_WINTER_RUNS}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {phase === "playing" && (
              <button
                type="button"
                onClick={() => actionRef.current?.finishEarly()}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-display text-[10px] sm:text-xs font-black uppercase text-amber-200 hover:bg-amber-400/25"
              >
                <Flag className="h-3.5 w-3.5" />
                {hudBoxes > 0 ? `Terminar (${hudBoxes})` : "Finalizar"}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Carrera Invernal"
              className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* SELECCIÓN DE LUCHADOR */}
        {phase === "select" && (
          <div className="mt-3 space-y-4">
            {progress.pendingGifts > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-400/15 p-3">
                <div className="flex items-center gap-2.5">
                  <Gift className="h-5 w-5 shrink-0 text-amber-300" />
                  <div className="text-left">
                    <p className="font-display text-xs sm:text-sm font-black uppercase text-amber-200">
                      Tienes {progress.pendingGifts}{" "}
                      {progress.pendingGifts === 1
                        ? "regalo pendiente"
                        : "regalos pendientes"}
                    </p>
                    <p className="text-[11px] text-zinc-200">
                      Costo de desbloqueo #{progress.unlockCount + 1}:{" "}
                      <strong>{nextUnlockCost.toLocaleString("es-MX")} Coins</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.unlock();
                    setRunSummary(null);
                    setPhase("giftBurst");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 font-display text-xs font-black uppercase text-black hover:bg-amber-300"
                >
                  <Coins className="h-4 w-4" />
                  Abrir Pendientes
                </button>
              </div>
            )}

            <p className="text-xs sm:text-sm text-zinc-300">
              Elige tu luchador para correr por los 3 carriles nevados.{" "}
              {canEarnBoxes
                ? "Esquiva árboles, rocas y casas nevadas, y atrapa hasta 15 cajas de regalo por carrera."
                : "Ya completaste tus 5 partidas premiadas de hoy, pero puedes seguir jugando para sumar puntos de Rank y superar tu récord."}
            </p>

            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2">
              {CHARACTERS.map((char) => {
                const unlocked = isCharacterUnlocked(char, wins, unlockedFighters);
                const selected = fighterId === char.id;
                const skin = getEquippedSkinForFighter(char.id, profile);
                return (
                  <button
                    key={char.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => setFighterId(char.id)}
                    className={cn(
                      "flex min-w-[116px] shrink-0 snap-start flex-col items-center rounded-xl border p-2.5 transition-all",
                      selected
                        ? "border-cyan-400 bg-cyan-400/15 shadow-[0_0_16px_rgba(34,211,238,0.3)]"
                        : "border-white/10 bg-black/50",
                      !unlocked && "cursor-not-allowed opacity-35"
                    )}
                  >
                    <FighterPreview
                      fighterId={char.id}
                      skin={skin}
                      alt={char.name}
                      animateIdle
                      grayscale={!unlocked}
                      className="h-14 w-14"
                    />
                    <span className="mt-1 font-display text-xs font-bold text-white">
                      {char.name}
                    </span>
                    <span className="text-[9px] text-cyan-300 truncate max-w-full">
                      {skin.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>
                Récord actual:{" "}
                <strong className="text-cyan-300">{progress.bestScore}m</strong>
              </span>
              <button
                type="button"
                onClick={startNewRun}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-6 py-2.5 font-display text-sm font-black uppercase tracking-wider text-black shadow-[0_0_20px_rgba(34,211,238,0.45)] hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-black" />
                ¡CORRER AHORA!
              </button>
            </div>
          </div>
        )}

        {/* PISTA EN JUEGO */}
        {phase === "playing" && (
          <div className="mt-1.5 flex min-h-0 flex-1 flex-col justify-between gap-1.5">
            <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-1 text-xs font-bold">
              <span className="font-mono text-cyan-300">
                DISTANCIA: {hudDistance}m
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-amber-300">
                <Gift className="h-3.5 w-3.5" />
                REGALOS: {hudBoxes}/{MAX_GIFTS_PER_RUN}
                {!canEarnBoxes && (
                  <span className="text-[10px] text-zinc-400">(Modo Rank)</span>
                )}
              </span>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-cyan-500/35 bg-[#040914]">
              <canvas
                ref={canvasRef}
                width={960}
                height={420}
                className="max-h-full max-w-full h-auto w-auto object-contain touch-none"
              />

              {showStartNotice && (
                <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
                  <div className="rounded-xl border border-amber-300/80 bg-black/80 px-3.5 py-1.5 text-center shadow-[0_0_20px_rgba(251,191,36,0.35)] backdrop-blur-sm">
                    <p className="font-display text-xs sm:text-base font-black uppercase tracking-wide text-amber-300">
                      ¡Solo agarra los regalos y esquiva los obstáculos!
                    </p>
                  </div>
                </div>
              )}

              {giftToast && (
                <div
                  key={giftToast.key}
                  className="pointer-events-none absolute right-3 top-3 animate-bounce rounded-xl border border-amber-300 bg-amber-400/95 px-3 py-1.5 shadow-[0_0_20px_rgba(251,191,36,0.6)]"
                >
                  <p className="font-display text-xs sm:text-sm font-black uppercase text-black">
                    +1 REGALO • Total: +{giftToast.count}{" "}
                    {giftToast.count === 1 ? "REGALO" : "REGALOS"}
                  </p>
                </div>
              )}

              {saving && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                  <p className="font-display text-sm font-black uppercase text-cyan-300">
                    Guardando carrera...
                  </p>
                </div>
              )}
            </div>

            {/* Controles visibles en PC y móvil */}
            <div className="grid shrink-0 grid-cols-4 gap-2 sm:gap-3 touch-none select-none">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  actionRef.current?.moveLeft();
                }}
                className="flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border-2 border-white/25 bg-zinc-900/95 font-display text-xs sm:text-sm font-black uppercase text-white shadow-lg active:scale-95 active:border-cyan-400"
              >
                <span className="flex items-center gap-1">
                  <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                  IZQ
                </span>
                <span className="text-[9px] font-mono text-zinc-400">← / A</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  actionRef.current?.jump();
                }}
                className="flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border-2 border-cyan-400/50 bg-cyan-500/20 font-display text-xs sm:text-sm font-black uppercase text-cyan-100 shadow-lg active:scale-95 active:bg-cyan-500/35"
              >
                <span className="flex items-center gap-1">
                  <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
                  SALTAR
                </span>
                <span className="text-[9px] font-mono text-cyan-200/80">
                  ↑ / W / Espacio
                </span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  actionRef.current?.slide();
                }}
                className="flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border-2 border-sky-400/50 bg-sky-500/20 font-display text-xs sm:text-sm font-black uppercase text-sky-100 shadow-lg active:scale-95 active:bg-sky-500/35"
              >
                <span className="flex items-center gap-1">
                  <ArrowDown className="h-4 w-4 sm:h-5 sm:w-5" />
                  DESLIZAR
                </span>
                <span className="text-[9px] font-mono text-sky-200/80">↓ / S</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  actionRef.current?.moveRight();
                }}
                className="flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border-2 border-white/25 bg-zinc-900/95 font-display text-xs sm:text-sm font-black uppercase text-white shadow-lg active:scale-95 active:border-cyan-400"
              >
                <span className="flex items-center gap-1">
                  DER
                  <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="text-[9px] font-mono text-zinc-400">→ / D</span>
              </button>
            </div>
          </div>
        )}

        {/* RESULTADO CUANDO NO HAY REGALOS PENDIENTES */}
        {phase === "result" && (
          <div className="mt-4 space-y-4 text-center">
            <div className="rounded-xl border border-cyan-400/30 bg-black/50 p-5">
              <p className="font-display text-xl font-black uppercase tracking-wide text-white">
                FIN DE CARRERA
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-6 text-xs sm:text-sm">
                <span className="font-mono text-zinc-300">
                  Distancia:{" "}
                  <strong className="text-white">
                    {runSummary?.distance ?? hudDistance}m
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                  <Trophy className="h-4 w-4" />+
                  {runSummary?.rankPointsEarned ?? "..."} Rank
                </span>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              {runSummary?.wasRewardedRun
                ? "No atrapaste regalos en esta carrera. ¡Inténtalo de nuevo!"
                : "Partida completada. ¡Tus puntos de Rank y récord han sido sumados!"}
            </p>

            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={startNewRun}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-5 py-2.5 font-display text-xs font-black uppercase text-black hover:bg-cyan-300"
              >
                <RotateCcw className="h-4 w-4" />
                Jugar de Nuevo
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 bg-zinc-900 px-5 py-2.5 font-display text-xs font-black uppercase text-zinc-300 hover:text-white"
              >
                Volver al Lobby
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ctxAvailable(canvas: HTMLCanvasElement | null): boolean {
  return Boolean(canvas && canvas.getContext("2d"));
}
