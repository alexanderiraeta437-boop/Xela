import type { UserProfile } from "@/types";
import { getCharacterById } from "@/constants/characters";

export type SkinAccessory = "none" | "santaHat" | "frostCrown" | "goldHalo";

export interface FighterSkin {
  id: string;
  fighterId: string;
  name: string;
  rarity: "base" | "pro" | "festive";
  primaryColor: string;
  accentColor: string;
  auraColor: string;
  accessory: SkinAccessory;
  priceCoins?: number; // si es undefined o 0, solo por evento/default
  isWinterExclusive?: boolean;
}

const UNLOCKED_SKINS_KEY = "xela_unlocked_skins";
const EQUIPPED_SKINS_KEY = "xela_equipped_skins";

const FESTIVE_SKIN_DEFS: Record<string, { name: string; primary: string; accent: string; aura: string; accessory: SkinAccessory }> = {
  kai: { name: "Kai Santa Volt", primary: "#DC2626", accent: "#38BDF8", aura: "#FACC15", accessory: "santaHat" },
  nova: { name: "Nova Estrella Polar", primary: "#E0F2FE", accent: "#00F0FF", aura: "#7DD3FC", accessory: "frostCrown" },
  rex: { name: "Rex Rompehielos", primary: "#991B1B", accent: "#F59E0B", aura: "#FDE047", accessory: "santaHat" },
  lyra: { name: "Lyra Ventisca", primary: "#312E81", accent: "#A5F3FC", aura: "#38BDF8", accessory: "frostCrown" },
  blaze: { name: "Blaze Chimenea", primary: "#B91C1C", accent: "#FBBF24", aura: "#FB923C", accessory: "santaHat" },
  echo: { name: "Echo Villancico", primary: "#065F46", accent: "#34D399", aura: "#FDE047", accessory: "goldHalo" },
  vex: { name: "Vex Hielo Cero", primary: "#0F172A", accent: "#22D3EE", aura: "#67E8F9", accessory: "frostCrown" },
  aether: { name: "Aether Reno Dorado", primary: "#78350F", accent: "#FDE047", aura: "#FEF08A", accessory: "goldHalo" },
};

const PRO_SKIN_DEFS: Record<string, { name: string; primary: string; accent: string; aura: string; price: number }> = {
  kai: { name: "Kai Plasma Oscuro", primary: "#0F172A", accent: "#00F0FF", aura: "#06B6D4", price: 500 },
  nova: { name: "Nova Eclipse", primary: "#1E1B4B", accent: "#F472B6", aura: "#EC4899", price: 550 },
  rex: { name: "Rex Titanio", primary: "#18181B", accent: "#FB923C", aura: "#F97316", price: 600 },
  lyra: { name: "Lyra Carmesí", primary: "#450A0A", accent: "#FB7185", aura: "#F43F5E", price: 600 },
  blaze: { name: "Blaze Magma Azul", primary: "#082F49", accent: "#38BDF8", aura: "#0EA5E9", price: 650 },
  echo: { name: "Echo Neón Verde", primary: "#022C22", accent: "#4ADE80", aura: "#22C55E", price: 650 },
  vex: { name: "Vex Matrix Oro", primary: "#1C1917", accent: "#FACC15", aura: "#EAB308", price: 750 },
  aether: { name: "Aether Astral", primary: "#1E1B4B", accent: "#C084FC", aura: "#A855F7", price: 800 },
};

export const FIGHTER_SKINS: FighterSkin[] = Object.keys(FESTIVE_SKIN_DEFS).flatMap(
  (fighterId) => {
    const char = getCharacterById(fighterId);
    const pro = PRO_SKIN_DEFS[fighterId];
    const fest = FESTIVE_SKIN_DEFS[fighterId];

    return [
      {
        id: `default-${fighterId}`,
        fighterId,
        name: `${char.name} Clásico`,
        rarity: "base",
        primaryColor: "#0F172A",
        accentColor: char.themeColor,
        auraColor: char.themeColor,
        accessory: "none",
        priceCoins: 0,
      },
      {
        id: `pro-${fighterId}`,
        fighterId,
        name: pro.name,
        rarity: "pro",
        primaryColor: pro.primary,
        accentColor: pro.accent,
        auraColor: pro.aura,
        accessory: "goldHalo",
        priceCoins: pro.price,
      },
      {
        id: `xmas-${fighterId}`,
        fighterId,
        name: fest.name,
        rarity: "festive",
        primaryColor: fest.primary,
        accentColor: fest.accent,
        auraColor: fest.aura,
        accessory: fest.accessory,
        isWinterExclusive: true,
      },
    ];
  }
);

export function getSkinsForFighter(fighterId: string): FighterSkin[] {
  return FIGHTER_SKINS.filter((s) => s.fighterId === fighterId);
}

export function getChristmasSkins(): FighterSkin[] {
  return FIGHTER_SKINS.filter((s) => s.isWinterExclusive);
}

export function getSkinById(
  fighterId: string,
  skinId?: string | null
): FighterSkin {
  const list = getSkinsForFighter(fighterId);
  if (skinId) {
    const match = list.find((s) => s.id === skinId);
    if (match) return match;
  }
  return list[0];
}

export function getLocalUnlockedSkins(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(UNLOCKED_SKINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function saveLocalUnlockedSkins(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      UNLOCKED_SKINS_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignorar errores de cuota
  }
}

export function getLocalEquippedSkins(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(EQUIPPED_SKINS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalEquippedSkins(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EQUIPPED_SKINS_KEY, JSON.stringify(map));
  } catch {
    // Ignorar errores de cuota
  }
}

export function isSkinUnlocked(
  skinId: string,
  profile?: UserProfile | null
): boolean {
  if (skinId.startsWith("default-")) return true;
  const local = getLocalUnlockedSkins();
  const remote = profile?.unlockedSkins ?? [];
  return local.includes(skinId) || remote.includes(skinId);
}

export function getEquippedSkinForFighter(
  fighterId: string,
  profile?: UserProfile | null
): FighterSkin {
  const localMap = getLocalEquippedSkins();
  const skinId =
    profile?.equippedSkins?.[fighterId] ?? localMap[fighterId] ?? `default-${fighterId}`;
  return getSkinById(fighterId, skinId);
}
