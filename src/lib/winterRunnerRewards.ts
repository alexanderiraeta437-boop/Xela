import type { UserProfile } from "@/types";
import { AVATARS } from "@/constants/avatars";
import { getChristmasSkins, type FighterSkin } from "@/lib/skins";
import { getWinterDateKey } from "@/lib/winterEvent";

export const MAX_DAILY_WINTER_RUNS = 5;
export const MAX_GIFTS_PER_RUN = 15;
export const GIFT_UNLOCK_STEP_COINS = 500;
const RUNNER_PROGRESS_KEY = "xela_winter_runner_progress";

export interface WinterRunnerProgress {
  date: string;
  dailyRewardRuns: number;
  bestScore: number;
  pendingGifts: number;
  unlockCount: number;
}

export interface WinterBoxRewardResult {
  category: "coins" | "troll" | "avatar" | "skin";
  label: string;
  detail: string;
  coinsAwarded: number;
  unlockedAvatarId?: string;
  avatarName?: string;
  avatarSrc?: string;
  unlockedSkinId?: string;
  skinName?: string;
  skinFighterId?: string;
  skinAccentColor?: string;
  convertedDuplicate?: boolean;
  isTroll?: boolean;
}

/**
 * Calcula el costo progresivo de desbloqueo según el número de desbloqueos realizados:
 * - 1er desbloqueo (unlockCount=0): 500 Coins
 * - 2do desbloqueo (unlockCount=1): 1,000 Coins
 * - 3er desbloqueo (unlockCount=2): 1,500 Coins
 * - Siguientes: 500 * (unlockCount + 1)
 */
export function getNextGiftUnlockCost(unlockCount: number): number {
  const step = Math.max(0, Math.floor(Number(unlockCount) || 0)) + 1;
  return step * GIFT_UNLOCK_STEP_COINS;
}

/**
 * Calcula puntos de Rank al finalizar una partida según desempeño.
 */
export function calculateWinterRunnerRankPoints(params: {
  distance: number;
  obstaclesCleared: number;
  boxesCaught: number;
}): number {
  const { distance, obstaclesCleared, boxesCaught } = params;
  const raw = Math.round(distance / 30 + obstaclesCleared * 2 + boxesCaught * 2);
  return Math.max(5, Math.min(150, raw));
}

export function getLocalWinterRunnerProgress(): WinterRunnerProgress {
  const today = getWinterDateKey();
  if (typeof window === "undefined") {
    return {
      date: today,
      dailyRewardRuns: 0,
      bestScore: 0,
      pendingGifts: 0,
      unlockCount: 0,
    };
  }
  try {
    const raw = window.localStorage.getItem(RUNNER_PROGRESS_KEY);
    if (!raw) {
      return {
        date: today,
        dailyRewardRuns: 0,
        bestScore: 0,
        pendingGifts: 0,
        unlockCount: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<WinterRunnerProgress>;
    const bestScore = Math.max(0, Math.floor(Number(parsed.bestScore ?? 0) || 0));
    const pendingGifts = Math.min(
      MAX_GIFTS_PER_RUN,
      Math.max(0, Math.floor(Number(parsed.pendingGifts ?? 0) || 0))
    );
    if (parsed.date !== today) {
      return {
        date: today,
        dailyRewardRuns: 0,
        bestScore,
        pendingGifts,
        unlockCount: 0,
      };
    }
    return {
      date: today,
      dailyRewardRuns: Math.min(
        MAX_DAILY_WINTER_RUNS,
        Math.max(0, Math.floor(Number(parsed.dailyRewardRuns ?? 0) || 0))
      ),
      bestScore,
      pendingGifts,
      unlockCount: Math.max(0, Math.floor(Number(parsed.unlockCount ?? 0) || 0)),
    };
  } catch {
    return {
      date: today,
      dailyRewardRuns: 0,
      bestScore: 0,
      pendingGifts: 0,
      unlockCount: 0,
    };
  }
}

export function saveLocalWinterRunnerProgress(p: WinterRunnerProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RUNNER_PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // Ignorar errores de cuota
  }
}

export function getWinterRunnerProgress(
  profile?: UserProfile | null
): WinterRunnerProgress {
  const today = getWinterDateKey();
  const local = getLocalWinterRunnerProgress();
  const remote = profile?.winterEventProgress;
  if (!remote) {
    return local;
  }

  const remoteSameDay = remote.date === today;
  const remoteUnlockCount = remoteSameDay
    ? Math.max(0, Math.floor(Number(remote.unlockCount ?? 0) || 0))
    : 0;
  const remoteDailyRuns = remoteSameDay
    ? Math.min(
        MAX_DAILY_WINTER_RUNS,
        Math.max(0, Math.floor(Number(remote.dailyRewardRuns ?? 0) || 0))
      )
    : 0;
  const remoteBest = Math.max(0, Math.floor(Number(remote.bestScore ?? 0) || 0));
  const remotePending = Math.min(
    MAX_GIFTS_PER_RUN,
    Math.max(0, Math.floor(Number(remote.pendingGifts ?? 0) || 0))
  );

  let pendingGifts = local.pendingGifts;
  if (remoteSameDay) {
    if (remoteUnlockCount > local.unlockCount) {
      pendingGifts = remotePending;
    } else if (local.unlockCount === remoteUnlockCount) {
      pendingGifts = Math.max(local.pendingGifts, remotePending);
    }
  } else {
    pendingGifts = Math.max(local.pendingGifts, remotePending);
  }

  return {
    date: today,
    dailyRewardRuns: Math.min(
      MAX_DAILY_WINTER_RUNS,
      Math.max(local.dailyRewardRuns, remoteDailyRuns)
    ),
    bestScore: Math.max(local.bestScore, remoteBest),
    pendingGifts,
    unlockCount: Math.max(local.unlockCount, remoteUnlockCount),
  };
}

const WEIGHTED_COIN_REWARDS: readonly { amount: number; weight: number }[] = [
  { amount: 100, weight: 18 },
  { amount: 125, weight: 14 },
  { amount: 150, weight: 15 },
  { amount: 200, weight: 16 },
  { amount: 250, weight: 13 },
  { amount: 300, weight: 10 },
  { amount: 350, weight: 6 },
  { amount: 400, weight: 4 },
  { amount: 450, weight: 2 },
  { amount: 500, weight: 2 },
];

const TOTAL_COIN_WEIGHT = WEIGHTED_COIN_REWARDS.reduce(
  (sum, item) => sum + item.weight,
  0
);

function pickWeightedCoins(): number {
  let cursor = Math.random() * TOTAL_COIN_WEIGHT;
  for (const item of WEIGHTED_COIN_REWARDS) {
    cursor -= item.weight;
    if (cursor <= 0) return item.amount;
  }
  return 200;
}

const DUPLICATE_AVATAR_COINS = 250;
const DUPLICATE_SKIN_COINS = 350;

/**
 * Sortea una Caja de Regalo con probabilidades variadas:
 * - 8% Premio troleo: 1 Coin
 * - 14% Skin navideña exclusiva de caja (si ya la posee, se convierte en 350 Coins)
 * - 22% Icono de perfil (si ya lo posee, se convierte en 250 Coins)
 * - 56% Monedas variadas entre 100 y 500 Coins como máximo
 */
export function rollWinterBoxReward(
  ownedAvatars: Set<string>,
  ownedSkins?: Set<string>
): WinterBoxRewardResult {
  const roll = Math.random();

  if (roll < 0.08) {
    return {
      category: "troll",
      label: "+1 Coin",
      detail: "¡Premio troleo navideño! Sigue abriendo regalos.",
      coinsAwarded: 1,
      isTroll: true,
    };
  }

  if (roll < 0.22) {
    const xmasSkins: FighterSkin[] = getChristmasSkins();
    const skin =
      xmasSkins[Math.floor(Math.random() * xmasSkins.length)] ?? xmasSkins[0];
    if (skin && ownedSkins) {
      if (ownedSkins.has(skin.id)) {
        return {
          category: "skin",
          label: `+${DUPLICATE_SKIN_COINS} Coins`,
          detail: `Skin ${skin.name} repetida → convertida a monedas`,
          coinsAwarded: DUPLICATE_SKIN_COINS,
          skinName: skin.name,
          skinFighterId: skin.fighterId,
          skinAccentColor: skin.accentColor,
          convertedDuplicate: true,
        };
      }
      ownedSkins.add(skin.id);
      return {
        category: "skin",
        label: `Skin: ${skin.name}`,
        detail: "¡Nueva skin navideña exclusiva de caja!",
        coinsAwarded: 0,
        unlockedSkinId: skin.id,
        skinName: skin.name,
        skinFighterId: skin.fighterId,
        skinAccentColor: skin.accentColor,
      };
    }
  }

  if (roll < 0.44) {
    const avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)] ?? AVATARS[0];
    if (ownedAvatars.has(avatar.id)) {
      return {
        category: "avatar",
        label: `+${DUPLICATE_AVATAR_COINS} Coins`,
        detail: `Icono ${avatar.name} repetido → convertido a monedas`,
        coinsAwarded: DUPLICATE_AVATAR_COINS,
        avatarName: avatar.name,
        avatarSrc: avatar.src,
        convertedDuplicate: true,
      };
    }
    ownedAvatars.add(avatar.id);
    return {
      category: "avatar",
      label: `Icono: ${avatar.name}`,
      detail: "¡Nuevo icono de perfil desbloqueado!",
      coinsAwarded: 0,
      unlockedAvatarId: avatar.id,
      avatarName: avatar.name,
      avatarSrc: avatar.src,
    };
  }

  const coins = pickWeightedCoins();
  return {
    category: "coins",
    label: `+${coins.toLocaleString("es-MX")} Coins`,
    detail:
      coins >= 400
        ? "¡Tesoro mayor de Navidad!"
        : "Recompensa navideña en monedas",
    coinsAwarded: coins,
  };
}
