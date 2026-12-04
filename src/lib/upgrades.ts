import type {
  FighterUpgradeLevels,
  FighterUpgradeStat,
  UserProfile,
} from "@/types";

export const UPGRADE_MAX_LEVEL = 5;
const STORAGE_KEY = "xela_fighter_upgrades";

export const DEFAULT_FIGHTER_UPGRADES: FighterUpgradeLevels = {
  power: 1,
  speed: 1,
  hp: 1,
};

/**
 * Costo progresivo en monedas para subir del nivel actual al siguiente (1->2, 2->3, 3->4, 4->5).
 */
export const UPGRADE_COSTS: Record<number, number> = {
  1: 100,
  2: 220,
  3: 380,
  4: 600,
};

export function getNextUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= UPGRADE_MAX_LEVEL) return null;
  return UPGRADE_COSTS[currentLevel] ?? 600;
}

export function normalizeUpgradeLevels(
  raw?: Partial<FighterUpgradeLevels> | null
): FighterUpgradeLevels {
  const clamp = (val: unknown) => {
    const num = typeof val === "number" ? Math.round(val) : 1;
    return Math.min(UPGRADE_MAX_LEVEL, Math.max(1, num));
  };
  return {
    power: clamp(raw?.power),
    speed: clamp(raw?.speed),
    hp: clamp(raw?.hp),
  };
}

export function getLocalFighterUpgrades(): Record<string, FighterUpgradeLevels> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<FighterUpgradeLevels>>;
    const result: Record<string, FighterUpgradeLevels> = {};
    for (const [id, levels] of Object.entries(parsed)) {
      result[id] = normalizeUpgradeLevels(levels);
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLocalFighterUpgrades(
  upgrades: Record<string, FighterUpgradeLevels>
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(upgrades));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

export function getFighterUpgradeLevels(
  fighterId: string,
  profile?: UserProfile | null
): FighterUpgradeLevels {
  const localMap = getLocalFighterUpgrades();
  const fromProfile = profile?.fighterUpgrades?.[fighterId];
  const fromLocal = localMap[fighterId];

  return {
    power: Math.max(fromProfile?.power ?? 1, fromLocal?.power ?? 1),
    speed: Math.max(fromProfile?.speed ?? 1, fromLocal?.speed ?? 1),
    hp: Math.max(fromProfile?.hp ?? 1, fromLocal?.hp ?? 1),
  };
}

export function computeUpgradeMultipliers(
  levels?: Partial<FighterUpgradeLevels> | null
): {
  powerMult: number;
  speedMult: number;
  hpMult: number;
} {
  const norm = normalizeUpgradeLevels(levels);
  return {
    powerMult: 1 + (norm.power - 1) * 0.08,
    speedMult: 1 + (norm.speed - 1) * 0.06,
    hpMult: 1 + (norm.hp - 1) * 0.08,
  };
}

export const UPGRADE_STAT_META: {
  key: FighterUpgradeStat;
  label: string;
  bonusPerLevel: string;
  color: string;
}[] = [
  {
    key: "power",
    label: "Poder",
    bonusPerLevel: "+8% Daño/nivel",
    color: "#FF1E42",
  },
  {
    key: "speed",
    label: "Velocidad",
    bonusPerLevel: "+6% Vel./nivel",
    color: "#00F0FF",
  },
  {
    key: "hp",
    label: "Vida",
    bonusPerLevel: "+8% Vida/nivel",
    color: "#10B981",
  },
];
