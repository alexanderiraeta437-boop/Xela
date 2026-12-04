import type { User } from "firebase/auth";
import { DEFAULT_FIGHTER_IDS } from "@/constants/characters";
import { DEFAULT_FREE_AVATAR_ID } from "@/constants/avatars";
import type { UserProfile } from "@/types";

export const CACHED_SESSION_KEY = "xela_cached_session";
export const LEGAL_ACCEPTED_KEY = "duelo_extremo_legal_accepted";

/**
 * Devuelve la fecha calendario local en formato YYYY-MM-DD.
 */
export function getLocalCalendarDate(ms = Date.now()): string {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Normaliza un perfil garantizando que todos los campos de sesión, economía,
 * artefactos, avatares y migración segura existan incluso en cuentas antiguas.
 */
export function normalizeUserProfile(
  raw: Partial<UserProfile> & { uid: string }
): UserProfile {
  const docData = raw;

  const unlockedFighters =
    Array.isArray(docData.unlockedFighters) && docData.unlockedFighters.length > 0
      ? Array.from(new Set([...DEFAULT_FIGHTER_IDS, ...docData.unlockedFighters]))
      : [...DEFAULT_FIGHTER_IDS];

  const unlockedAvatars = Array.isArray(docData.unlockedAvatars)
    ? Array.from(new Set([DEFAULT_FREE_AVATAR_ID, ...docData.unlockedAvatars]))
    : [DEFAULT_FREE_AVATAR_ID];

  const avatarId =
    docData.avatarId && unlockedAvatars.includes(docData.avatarId)
      ? docData.avatarId
      : DEFAULT_FREE_AVATAR_ID;

  const rawOwned = docData.ownedArtifacts ?? docData.inventory ?? [];
  const rawInventory = docData.inventory ?? docData.ownedArtifacts ?? [];
  const mergedArtifacts = Array.from(
    new Set([
      ...(Array.isArray(rawOwned) ? rawOwned : []),
      ...(Array.isArray(rawInventory) ? rawInventory : []),
    ])
  );

  const equippedArtifacts: Record<string, string[]> = {};
  if (docData.equippedArtifacts && typeof docData.equippedArtifacts === "object") {
    for (const [fighterId, list] of Object.entries(docData.equippedArtifacts)) {
      if (Array.isArray(list)) {
        equippedArtifacts[fighterId] = Array.from(new Set(list));
      }
    }
  }

  const rawPoints = docData.rankingPoints ?? docData.points ?? 1000;
  const rankingPoints =
    typeof rawPoints === "number" && Number.isFinite(rawPoints)
      ? Math.max(0, Math.floor(rawPoints))
      : 1000;

  const rawCoins = docData.coins ?? 0;
  const coins =
    typeof rawCoins === "number" && Number.isFinite(rawCoins)
      ? Math.max(0, Math.floor(rawCoins))
      : 0;

  const rawWins = docData.wins ?? 0;
  const wins =
    typeof rawWins === "number" && Number.isFinite(rawWins)
      ? Math.max(0, Math.floor(rawWins))
      : 0;

  const rawLosses = docData.losses ?? 0;
  const losses =
    typeof rawLosses === "number" && Number.isFinite(rawLosses)
      ? Math.max(0, Math.floor(rawLosses))
      : 0;

  const rawWinStreak = docData.winStreak ?? 0;
  const winStreak =
    typeof rawWinStreak === "number" && Number.isFinite(rawWinStreak)
      ? Math.max(0, Math.floor(rawWinStreak))
      : 0;

  const rawLevel = docData.level ?? Math.max(1, Math.floor(wins / 3) + 1);
  const level =
    typeof rawLevel === "number" && Number.isFinite(rawLevel)
      ? Math.max(1, Math.floor(rawLevel))
      : 1;

  const rawStreak = docData.streak ?? docData.loginStreak ?? 0;
  const streak =
    typeof rawStreak === "number" && Number.isFinite(rawStreak)
      ? Math.max(0, Math.floor(rawStreak))
      : 0;

  const lastClaimTimestamp =
    typeof docData.lastClaimTimestamp === "number" &&
    Number.isFinite(docData.lastClaimTimestamp)
      ? docData.lastClaimTimestamp
      : null;

  const lastClaimDate =
    typeof docData.lastClaimDate === "string" && docData.lastClaimDate.trim()
      ? docData.lastClaimDate.trim()
      : lastClaimTimestamp
        ? getLocalCalendarDate(lastClaimTimestamp)
        : "";

  const legalLocal =
    typeof window !== "undefined" &&
    localStorage.getItem(LEGAL_ACCEPTED_KEY) === "true";

  const winterEventProgress =
    docData.winterEventProgress && typeof docData.winterEventProgress === "object"
      ? {
          date:
            typeof docData.winterEventProgress.date === "string"
              ? docData.winterEventProgress.date
              : "",
          dailyRewardRuns: Math.max(
            0,
            Math.floor(Number(docData.winterEventProgress.dailyRewardRuns ?? 0) || 0)
          ),
          bestScore: Math.max(
            0,
            Math.floor(Number(docData.winterEventProgress.bestScore ?? 0) || 0)
          ),
          pendingGifts: Math.max(
            0,
            Math.floor(Number(docData.winterEventProgress.pendingGifts ?? 0) || 0)
          ),
          unlockCount: Math.max(
            0,
            Math.floor(Number(docData.winterEventProgress.unlockCount ?? 0) || 0)
          ),
        }
      : undefined;

  return {
    uid: docData.uid,
    email: typeof docData.email === "string" ? docData.email : "",
    displayName:
      typeof docData.displayName === "string" && docData.displayName.trim()
        ? docData.displayName.trim()
        : "Luchador",
    avatarId,
    level,
    wins,
    losses,
    winStreak,
    unlockedFighters,
    rankingPoints,
    points: rankingPoints,
    coins,
    loginStreak: streak,
    streak,
    lastClaimDate,
    lastClaimTimestamp,
    ownedArtifacts: mergedArtifacts,
    inventory: mergedArtifacts,
    equippedArtifacts,
    ...(docData.fighterUpgrades ? { fighterUpgrades: docData.fighterUpgrades } : {}),
    ...(Array.isArray(docData.claimedGifts) ? { claimedGifts: docData.claimedGifts } : {}),
    ...(Array.isArray(docData.winterTreeClaimed)
      ? { winterTreeClaimed: docData.winterTreeClaimed }
      : {}),
    ...(winterEventProgress ? { winterEventProgress } : {}),
    ...(Array.isArray(docData.unlockedSkins) ? { unlockedSkins: docData.unlockedSkins } : {}),
    ...(docData.equippedSkins ? { equippedSkins: docData.equippedSkins } : {}),
    ...(typeof docData.newYear2027Claimed === "boolean"
      ? { newYear2027Claimed: docData.newYear2027Claimed }
      : {}),
    unlockedAvatars,
    legalAccepted: (docData.legalAccepted ?? false) || legalLocal,
    createdAt: docData.createdAt ?? null,
    lastLogin: docData.lastLogin ?? null,
  };
}

/**
 * Guarda una copia inmediata de la sesión autenticada en `localStorage` bajo `xela_cached_session`.
 */
export function saveCachedSession(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = normalizeUserProfile(profile);
    const sessionPayload: UserProfile = {
      ...normalized,
      createdAt:
        typeof normalized.createdAt === "number" ? normalized.createdAt : Date.now(),
      lastLogin:
        typeof normalized.lastLogin === "number" ? normalized.lastLogin : Date.now(),
    };
    localStorage.setItem(CACHED_SESSION_KEY, JSON.stringify(sessionPayload));
  } catch (err) {
    console.warn("No se pudo guardar xela_cached_session:", err);
  }
}

/**
 * Lee y valida `xela_cached_session` desde `localStorage`.
 */
export function getCachedSession(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHED_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile> | null;
    if (!parsed || typeof parsed.uid !== "string" || !parsed.uid.trim()) {
      return null;
    }
    return normalizeUserProfile({ ...parsed, uid: parsed.uid });
  } catch {
    return null;
  }
}

/**
 * Elimina `xela_cached_session` al cerrar sesión explícitamente.
 */
export function clearCachedSession(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CACHED_SESSION_KEY);
  } catch {
    // Ignorar error de almacenamiento
  }
}

/**
 * Crea un objeto compatible con `firebase/auth` `User` a partir de la sesión cacheada
 * para que todas las vistas protegidas funcionen sin conexión en el APK.
 */
export function createCachedAuthUser(session: UserProfile): User {
  return {
    uid: session.uid,
    email: session.email || null,
    displayName: session.displayName || null,
    emailVerified: true,
    isAnonymous: false,
    metadata: {},
    providerData: [],
    refreshToken: "",
    tenantId: null,
    phoneNumber: null,
    photoURL: null,
    providerId: "cached-session",
    delete: async () => {},
    getIdToken: async () => "",
    getIdTokenResult: async () => ({} as never),
    reload: async () => {},
    toJSON: () => ({ uid: session.uid, email: session.email }),
  } as unknown as User;
}
