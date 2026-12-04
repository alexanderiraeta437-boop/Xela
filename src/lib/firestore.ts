import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  increment,
  arrayUnion,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "./firebase";
import { ensureFirebasePersistence } from "./persistence";
import {
  CHARACTERS,
  DEFAULT_FIGHTER_IDS,
  getRequiredWins,
} from "@/constants/characters";
import {
  AVATARS,
  DEFAULT_FREE_AVATAR_ID,
  isAvatarUnlocked,
} from "@/constants/avatars";
import { getArtifactById } from "@/constants/artifacts";
import {
  LEGAL_ACCEPTED_KEY,
  getCachedSession,
  getLocalCalendarDate,
  normalizeUserProfile,
  saveCachedSession,
} from "@/lib/session";
import type {
  AIDifficulty,
  AppUpdateConfig,
  FightMode,
  FighterUpgradeStat,
  GlobalAnnouncement,
  PlayerGift,
  UserProfile,
} from "@/types";
import {
  getFighterUpgradeLevels,
  getLocalFighterUpgrades,
  getNextUpgradeCost,
  saveLocalFighterUpgrades,
} from "@/lib/upgrades";
import {
  getWinterDateKey,
  setRemoteForceWinterEvent,
} from "@/lib/winterEvent";
import {
  FIGHTER_SKINS,
  getLocalEquippedSkins,
  getLocalUnlockedSkins,
  saveLocalEquippedSkins,
  saveLocalUnlockedSkins,
} from "@/lib/skins";
import {
  calculateWinterRunnerRankPoints,
  getNextGiftUnlockCost,
  getWinterRunnerProgress,
  MAX_DAILY_WINTER_RUNS,
  MAX_GIFTS_PER_RUN,
  rollWinterBoxReward,
  saveLocalWinterRunnerProgress,
  type WinterBoxRewardResult,
} from "@/lib/winterRunnerRewards";

const USERS_COLLECTION = "users";
const CACHE_PREFIX = "xela_cached_profile_";
const PENDING_SYNC_PREFIX = "xela_pending_sync_";
const OFFLINE_DELTA_PREFIX = "xela_offline_delta_";
const CLAIMED_GIFTS_STORAGE_KEY = "xela_claimed_gifts";
const WINTER_TREE_STORAGE_KEY = "xela_winter_tree_claimed";
const NEW_YEAR_2027_STORAGE_KEY = "xela_newyear_2027_claimed";

interface OfflineProgressDelta {
  coins: number;
  wins: number;
  losses: number;
  rankingPoints: number;
}

export const DAILY_STREAK_MIN_MS = 24 * 60 * 60 * 1000;
export const DAILY_STREAK_MAX_MS = 48 * 60 * 60 * 1000;

export function saveCachedUserProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeUserProfile(profile);
  saveCachedSession(normalized);
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${normalized.uid}`,
      JSON.stringify(normalized)
    );
  } catch (err) {
    console.warn("No se pudo guardar perfil en caché local:", err);
  }
}

export function getCachedUserProfile(uid: string): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && parsed.uid) {
        return normalizeUserProfile({ ...parsed, uid: parsed.uid });
      }
    }
    const session = getCachedSession();
    if (session && session.uid === uid) return session;
    return null;
  } catch {
    return null;
  }
}

function markPendingSync(uid: string, pending: boolean): void {
  if (typeof window === "undefined") return;
  if (pending) {
    localStorage.setItem(`${PENDING_SYNC_PREFIX}${uid}`, "true");
  } else {
    localStorage.removeItem(`${PENDING_SYNC_PREFIX}${uid}`);
  }
}

function hasPendingSync(uid: string): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(`${PENDING_SYNC_PREFIX}${uid}`) === "true";
}

function getOfflineDelta(uid: string): OfflineProgressDelta {
  if (typeof window === "undefined") {
    return { coins: 0, wins: 0, losses: 0, rankingPoints: 0 };
  }
  try {
    const raw = localStorage.getItem(`${OFFLINE_DELTA_PREFIX}${uid}`);
    if (!raw) return { coins: 0, wins: 0, losses: 0, rankingPoints: 0 };
    const parsed = JSON.parse(raw) as Partial<OfflineProgressDelta>;
    return {
      coins: Number(parsed.coins) || 0,
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      rankingPoints: Number(parsed.rankingPoints) || 0,
    };
  } catch {
    return { coins: 0, wins: 0, losses: 0, rankingPoints: 0 };
  }
}

function addOfflineDelta(
  uid: string,
  delta: Partial<OfflineProgressDelta>
): void {
  if (typeof window === "undefined") return;
  const current = getOfflineDelta(uid);
  const next: OfflineProgressDelta = {
    coins: current.coins + (delta.coins ?? 0),
    wins: current.wins + (delta.wins ?? 0),
    losses: current.losses + (delta.losses ?? 0),
    rankingPoints: current.rankingPoints + (delta.rankingPoints ?? 0),
  };
  try {
    localStorage.setItem(`${OFFLINE_DELTA_PREFIX}${uid}`, JSON.stringify(next));
  } catch (err) {
    console.warn("No se pudo guardar delta offline en localStorage:", err);
  }
}

function clearOfflineDelta(uid: string): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(`${OFFLINE_DELTA_PREFIX}${uid}`);
}

function hasOfflineDelta(delta: OfflineProgressDelta): boolean {
  return (
    delta.coins !== 0 ||
    delta.wins !== 0 ||
    delta.losses !== 0 ||
    delta.rankingPoints !== 0
  );
}

async function persistProfileChanges(
  updatedProfile: UserProfile,
  firestoreFields: Record<string, unknown>,
  offlineDelta?: Partial<OfflineProgressDelta>
): Promise<UserProfile> {
  const normalized = normalizeUserProfile(updatedProfile);
  saveCachedUserProfile(normalized);

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    markPendingSync(normalized.uid, true);
    if (offlineDelta) {
      addOfflineDelta(normalized.uid, offlineDelta);
    }
    return normalized;
  }

  try {
    await ensureFirebasePersistence();
    const ref = doc(db, USERS_COLLECTION, normalized.uid);
    await setDoc(ref, firestoreFields, { merge: true });
    markPendingSync(normalized.uid, false);
  } catch (err) {
    console.warn("Sin conexión al guardar en Firestore, encolado localmente:", err);
    markPendingSync(normalized.uid, true);
    if (offlineDelta) {
      addOfflineDelta(normalized.uid, offlineDelta);
    }
  }

  return normalized;
}

export async function syncPendingOfflineProgress(
  uid: string
): Promise<UserProfile | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return null;
  const offlineDelta = getOfflineDelta(uid);
  if (!hasPendingSync(uid) && !hasOfflineDelta(offlineDelta)) return null;

  const localProfile = getCachedUserProfile(uid);
  if (!localProfile) {
    clearOfflineDelta(uid);
    markPendingSync(uid, false);
    return null;
  }

  await ensureFirebasePersistence();
  const ref = doc(db, USERS_COLLECTION, uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const docData = snap.data() as Partial<UserProfile>;
    const remote = normalizeUserProfile({
      ...docData,
      uid,
    });

    const mergedWins = Math.max(0, remote.wins + offlineDelta.wins);
    const mergedLosses = Math.max(0, remote.losses + offlineDelta.losses);
    const mergedCoins = Math.max(0, remote.coins + offlineDelta.coins);
    const mergedPoints = Math.max(
      0,
      remote.rankingPoints + offlineDelta.rankingPoints
    );
    const mergedLevel = Math.max(
      remote.level,
      localProfile.level,
      Math.floor(mergedWins / 3) + 1
    );
    const mergedStreak = localProfile.winStreak;
    const mergedFighters = Array.from(
      new Set([
        ...(remote.unlockedFighters ?? DEFAULT_FIGHTER_IDS),
        ...(localProfile.unlockedFighters ?? DEFAULT_FIGHTER_IDS),
      ])
    );
    const mergedOwnedArtifacts = Array.from(
      new Set([
        ...(remote.ownedArtifacts ?? []),
        ...(remote.inventory ?? []),
        ...(localProfile.ownedArtifacts ?? []),
        ...(localProfile.inventory ?? []),
      ])
    );
    const mergedUnlockedAvatars = Array.from(
      new Set([
        DEFAULT_FREE_AVATAR_ID,
        ...(remote.unlockedAvatars ?? []),
        ...(localProfile.unlockedAvatars ?? []),
      ])
    );
    const mergedUnlockedSkins = Array.from(
      new Set([
        ...(remote.unlockedSkins ?? []),
        ...(localProfile.unlockedSkins ?? []),
        ...getLocalUnlockedSkins(),
      ])
    );
    saveLocalUnlockedSkins(mergedUnlockedSkins);

    const localClaimTs = localProfile.lastClaimTimestamp ?? 0;
    const remoteClaimTs = remote.lastClaimTimestamp ?? 0;
    const useLocalClaim =
      localProfile.lastClaimDate >= remote.lastClaimDate &&
      localClaimTs >= remoteClaimTs;

    const mergedLastClaim = useLocalClaim
      ? localProfile.lastClaimTimestamp
      : remote.lastClaimTimestamp;
    const mergedLastClaimDate = useLocalClaim
      ? localProfile.lastClaimDate
      : remote.lastClaimDate;
    const mergedLoginStreak = useLocalClaim
      ? localProfile.streak
      : remote.streak;

    const payload: Record<string, unknown> = {
      displayName: localProfile.displayName,
      avatarId: mergedUnlockedAvatars.includes(localProfile.avatarId)
        ? localProfile.avatarId
        : DEFAULT_FREE_AVATAR_ID,
      level: mergedLevel,
      winStreak: mergedStreak,
      unlockedFighters: mergedFighters,
      loginStreak: mergedLoginStreak,
      streak: mergedLoginStreak,
      lastClaimDate: mergedLastClaimDate,
      lastClaimTimestamp: mergedLastClaim,
      ownedArtifacts: mergedOwnedArtifacts,
      inventory: mergedOwnedArtifacts,
      equippedArtifacts: localProfile.equippedArtifacts,
      unlockedAvatars: mergedUnlockedAvatars,
      unlockedSkins: mergedUnlockedSkins,
      legalAccepted: remote.legalAccepted || localProfile.legalAccepted,
      lastLogin: serverTimestamp(),
    };

    if (offlineDelta.wins !== 0) {
      payload.wins = increment(offlineDelta.wins);
    }
    if (offlineDelta.losses !== 0) {
      payload.losses = increment(offlineDelta.losses);
    }
    if (offlineDelta.coins !== 0) {
      payload.coins = increment(offlineDelta.coins);
    }
    if (offlineDelta.rankingPoints !== 0) {
      payload.rankingPoints = increment(offlineDelta.rankingPoints);
      payload.points = increment(offlineDelta.rankingPoints);
    }

    await setDoc(ref, payload, { merge: true });

    const mergedProfile = normalizeUserProfile({
      ...remote,
      displayName: localProfile.displayName,
      avatarId: payload.avatarId as string,
      level: mergedLevel,
      wins: mergedWins,
      losses: mergedLosses,
      winStreak: mergedStreak,
      rankingPoints: mergedPoints,
      points: mergedPoints,
      unlockedFighters: mergedFighters,
      coins: mergedCoins,
      loginStreak: mergedLoginStreak,
      streak: mergedLoginStreak,
      lastClaimDate: mergedLastClaimDate,
      lastClaimTimestamp: mergedLastClaim,
      ownedArtifacts: mergedOwnedArtifacts,
      inventory: mergedOwnedArtifacts,
      equippedArtifacts: localProfile.equippedArtifacts,
      unlockedAvatars: mergedUnlockedAvatars,
      unlockedSkins: mergedUnlockedSkins,
      legalAccepted: remote.legalAccepted || localProfile.legalAccepted,
      lastLogin: Date.now(),
    });

    saveCachedUserProfile(mergedProfile);
    clearOfflineDelta(uid);
    markPendingSync(uid, false);
    return mergedProfile;
  }

  clearOfflineDelta(uid);
  markPendingSync(uid, false);
  return localProfile;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return getCachedUserProfile(uid);
  }

  try {
    await ensureFirebasePersistence();
    const ref = doc(db, USERS_COLLECTION, uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return getCachedUserProfile(uid);
    const docData = snap.data() as Partial<UserProfile>;
    const profile = normalizeUserProfile({
      ...docData,
      uid,
    });
    saveCachedUserProfile(profile);
    return profile;
  } catch {
    return getCachedUserProfile(uid);
  }
}

export async function ensureUserProfile(
  user: User,
  overrideDisplayName?: string
): Promise<UserProfile> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const cached = getCachedUserProfile(user.uid);
    if (cached) return cached;
  }

  await ensureFirebasePersistence();
  const ref = doc(db, USERS_COLLECTION, user.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const docData = snap.data() as Partial<UserProfile>;
    const normalized = normalizeUserProfile({
      ...docData,
      uid: user.uid,
    });

    await setDoc(
      ref,
      {
        coins: docData.coins ?? normalized.coins ?? 0,
        level: docData.level ?? normalized.level ?? 1,
        wins: docData.wins ?? 0,
        losses: docData.losses ?? 0,
        winStreak: docData.winStreak ?? 0,
        points: docData.points ?? docData.rankingPoints ?? 1000,
        rankingPoints: docData.rankingPoints ?? docData.points ?? 1000,
        unlockedFighters: docData.unlockedFighters ?? normalized.unlockedFighters ?? DEFAULT_FIGHTER_IDS,
        inventory: docData.inventory ?? docData.ownedArtifacts ?? [],
        ownedArtifacts: docData.ownedArtifacts ?? docData.inventory ?? [],
        equippedArtifacts: docData.equippedArtifacts ?? {},
        unlockedAvatars: docData.unlockedAvatars ?? normalized.unlockedAvatars ?? [DEFAULT_FREE_AVATAR_ID],
        unlockedSkins: docData.unlockedSkins ?? normalized.unlockedSkins ?? [],
        streak: docData.streak ?? docData.loginStreak ?? 0,
        loginStreak: docData.loginStreak ?? docData.streak ?? 0,
        lastClaimDate: docData.lastClaimDate ?? normalized.lastClaimDate ?? "",
        legalAccepted: docData.legalAccepted ?? normalized.legalAccepted ?? false,
        lastLogin: serverTimestamp(),
      },
      { merge: true }
    );

    saveCachedUserProfile(normalized);
    return normalized;
  }

  const fallbackName =
    overrideDisplayName?.trim() ||
    user.displayName?.trim() ||
    user.email?.split("@")[0] ||
    "Luchador";

  const newProfileDoc = {
    uid: user.uid,
    email: user.email ?? "",
    displayName: fallbackName,
    avatarId: AVATARS[0].id,
    level: 1,
    wins: 0,
    losses: 0,
    winStreak: 0,
    unlockedFighters: [...DEFAULT_FIGHTER_IDS],
    rankingPoints: 1000,
    points: 1000,
    coins: 0,
    loginStreak: 0,
    streak: 0,
    lastClaimDate: "",
    lastClaimTimestamp: null,
    ownedArtifacts: [] as string[],
    inventory: [] as string[],
    equippedArtifacts: {} as Record<string, string[]>,
    unlockedAvatars: [DEFAULT_FREE_AVATAR_ID],
    unlockedSkins: [] as string[],
    legalAccepted:
      typeof window !== "undefined" &&
      localStorage.getItem(LEGAL_ACCEPTED_KEY) === "true",
    createdAt: serverTimestamp(),
    lastLogin: serverTimestamp(),
  };

  await setDoc(ref, newProfileDoc, { merge: true });
  const created = normalizeUserProfile({
    ...newProfileDoc,
    createdAt: Date.now(),
    lastLogin: Date.now(),
  });
  saveCachedUserProfile(created);
  return created;
}

export async function updateUserProfileData(
  uid: string,
  data: { displayName: string; avatarId: string }
): Promise<UserProfile | null> {
  const cleanName = data.displayName.trim();
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));

  if (!current) return null;

  const unlocked = current.unlockedAvatars ?? [DEFAULT_FREE_AVATAR_ID];
  const validAvatar = isAvatarUnlocked(data.avatarId, unlocked)
    ? data.avatarId
    : current.avatarId;

  const updated: UserProfile = {
    ...current,
    displayName: cleanName,
    avatarId: validAvatar,
  };

  return persistProfileChanges(updated, {
    displayName: cleanName,
    avatarId: validAvatar,
  });
}

export function calculatePointsDelta(
  won: boolean,
  mode: FightMode,
  difficulty: AIDifficulty = "medium",
  currentStreak = 0
): number {
  if (won) {
    const base =
      mode === "multiplayer"
        ? 35
        : difficulty === "hard"
          ? 30
          : difficulty === "medium"
            ? 20
            : 12;
    const streakBonus = Math.min(currentStreak * 3, 15);
    return base + streakBonus;
  }

  return mode === "multiplayer" ? -15 : -8;
}

export function calculateBattleCoins(
  won: boolean,
  mode: FightMode,
  difficulty: AIDifficulty = "medium"
): number {
  if (!won) return 5;
  if (mode === "multiplayer") return 50;
  if (difficulty === "hard") return 50;
  if (difficulty === "medium") return 35;
  return 20;
}

export async function recordMatchResult(params: {
  uid: string;
  won: boolean;
  mode: FightMode;
  difficulty?: AIDifficulty;
}): Promise<{
  updatedProfile: UserProfile;
  pointsDelta: number;
  coinsEarned: number;
  newlyUnlocked: string[];
}> {
  const { uid, won, mode, difficulty = "medium" } = params;

  if (typeof navigator !== "undefined" && navigator.onLine && hasPendingSync(uid)) {
    await syncPendingOfflineProgress(uid).catch(() => {});
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));

  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const nextWins = current.wins + (won ? 1 : 0);
  const nextLosses = current.losses + (won ? 0 : 1);
  const nextStreak = won ? current.winStreak + 1 : 0;
  const pointsDelta = calculatePointsDelta(
    won,
    mode,
    difficulty,
    current.winStreak
  );
  const coinsEarned = calculateBattleCoins(won, mode, difficulty);
  const nextPoints = Math.max(0, current.rankingPoints + pointsDelta);
  const nextCoins = Math.max(0, (current.coins ?? 0) + coinsEarned);

  const unlockedSet = new Set(
    current.unlockedFighters?.length
      ? current.unlockedFighters
      : DEFAULT_FIGHTER_IDS
  );
  const newlyUnlocked: string[] = [];

  for (const fighter of CHARACTERS) {
    const req = getRequiredWins(fighter.unlockCondition);
    if (nextWins >= req && !unlockedSet.has(fighter.id)) {
      unlockedSet.add(fighter.id);
      newlyUnlocked.push(fighter.id);
    }
  }

  const nextUnlocked = Array.from(unlockedSet);
  const nextLevel = Math.max(current.level ?? 1, Math.floor(nextWins / 3) + 1);

  const updatedProfile: UserProfile = {
    ...current,
    level: nextLevel,
    wins: nextWins,
    losses: nextLosses,
    winStreak: nextStreak,
    rankingPoints: nextPoints,
    points: nextPoints,
    coins: nextCoins,
    unlockedFighters: nextUnlocked,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    {
      level: nextLevel,
      wins: nextWins,
      losses: nextLosses,
      winStreak: nextStreak,
      rankingPoints: nextPoints,
      points: nextPoints,
      coins: nextCoins,
      unlockedFighters: nextUnlocked,
    },
    {
      coins: coinsEarned,
      wins: won ? 1 : 0,
      losses: won ? 0 : 1,
      rankingPoints: pointsDelta,
    }
  );

  return { updatedProfile: persisted, pointsDelta, coinsEarned, newlyUnlocked };
}

export function getDailyStreakStatus(
  profile: UserProfile | null,
  nowMs = Date.now()
): {
  canClaim: boolean;
  msUntilNextClaim: number;
  currentDisplayStreak: number;
  projectedStreak: number;
  projectedRewardCoins: number;
  streakExpired: boolean;
  todayDate: string;
} {
  const savedStreak = profile?.streak ?? profile?.loginStreak ?? 0;
  const lastClaimDate =
    profile?.lastClaimDate ||
    (profile?.lastClaimTimestamp
      ? getLocalCalendarDate(profile.lastClaimTimestamp)
      : "");

  const todayDate = getLocalCalendarDate(nowMs);
  const yesterdayObj = new Date(nowMs);
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);
  const yesterdayDate = getLocalCalendarDate(yesterdayObj.getTime());

  const nextMidnight = new Date(nowMs);
  nextMidnight.setHours(24, 0, 0, 0);
  const msUntilMidnight = Math.max(0, nextMidnight.getTime() - nowMs);

  if (!lastClaimDate) {
    return {
      canClaim: true,
      msUntilNextClaim: 0,
      currentDisplayStreak: savedStreak,
      projectedStreak: 1,
      projectedRewardCoins: Math.min(75, 25 + 1 * 5),
      streakExpired: false,
      todayDate,
    };
  }

  if (lastClaimDate === todayDate) {
    const nextStreak = savedStreak + 1;
    return {
      canClaim: false,
      msUntilNextClaim: msUntilMidnight,
      currentDisplayStreak: savedStreak,
      projectedStreak: nextStreak,
      projectedRewardCoins: Math.min(75, 25 + nextStreak * 5),
      streakExpired: false,
      todayDate,
    };
  }

  const isConsecutive = lastClaimDate === yesterdayDate;
  const streakExpired = !isConsecutive;
  const nextStreak = isConsecutive ? Math.max(1, savedStreak + 1) : 1;

  return {
    canClaim: true,
    msUntilNextClaim: 0,
    currentDisplayStreak: streakExpired ? 0 : savedStreak,
    projectedStreak: nextStreak,
    projectedRewardCoins: Math.min(75, 25 + nextStreak * 5),
    streakExpired,
    todayDate,
  };
}

export async function claimDailyStreakReward(uid: string): Promise<{
  updatedProfile: UserProfile;
  rewardCoins: number;
  newStreak: number;
}> {
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));

  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const now = Date.now();
  const status = getDailyStreakStatus(current, now);
  if (!status.canClaim) {
    throw new Error(
      "Ya reclamaste la recompensa de hoy. Vuelve a partir de las 12:00 AM."
    );
  }

  const newStreak = status.projectedStreak;
  const rewardCoins = Math.min(75, 25 + newStreak * 5);
  const nextCoins = (current.coins ?? 0) + rewardCoins;

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    loginStreak: newStreak,
    streak: newStreak,
    lastClaimDate: status.todayDate,
    lastClaimTimestamp: now,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      loginStreak: newStreak,
      streak: newStreak,
      lastClaimDate: status.todayDate,
      lastClaimTimestamp: now,
    },
    { coins: rewardCoins }
  );

  return {
    updatedProfile: persisted,
    rewardCoins,
    newStreak,
  };
}

export async function purchaseArtifact(
  uid: string,
  artifactId: string
): Promise<UserProfile> {
  const artifact = getArtifactById(artifactId);
  if (!artifact) {
    throw new Error("El artefacto no existe.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  if (current.ownedArtifacts.includes(artifactId)) {
    throw new Error("Ya posees este artefacto.");
  }

  if (current.coins < artifact.price) {
    throw new Error(
      `Necesitas ${artifact.price} Xela Coins para comprar este artefacto.`
    );
  }

  const nextCoins = current.coins - artifact.price;
  const nextOwned = Array.from(new Set([...current.ownedArtifacts, artifactId]));

  const currentFighterEquipped = current.equippedArtifacts[artifact.fighterId] ?? [];
  const filteredSameSlot = currentFighterEquipped.filter((id) => {
    const existing = getArtifactById(id);
    return existing && existing.slot !== artifact.slot;
  });
  const nextEquipped = {
    ...current.equippedArtifacts,
    [artifact.fighterId]: [...filteredSameSlot, artifactId],
  };

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    ownedArtifacts: nextOwned,
    inventory: nextOwned,
    equippedArtifacts: nextEquipped,
  };

  return persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      ownedArtifacts: nextOwned,
      inventory: nextOwned,
      equippedArtifacts: nextEquipped,
    },
    { coins: -artifact.price }
  );
}

export async function toggleEquipArtifact(
  uid: string,
  artifactId: string
): Promise<UserProfile> {
  const artifact = getArtifactById(artifactId);
  if (!artifact) {
    throw new Error("El artefacto no existe.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  if (!current.ownedArtifacts.includes(artifactId)) {
    throw new Error("Debes comprar este artefacto primero.");
  }

  const currentList = current.equippedArtifacts[artifact.fighterId] ?? [];
  const isEquipped = currentList.includes(artifactId);

  const nextList = isEquipped
    ? currentList.filter((id) => id !== artifactId)
    : [
        ...currentList.filter((id) => {
          const item = getArtifactById(id);
          return item && item.slot !== artifact.slot;
        }),
        artifactId,
      ];

  const nextEquipped = {
    ...current.equippedArtifacts,
    [artifact.fighterId]: nextList,
  };

  const updatedProfile: UserProfile = {
    ...current,
    equippedArtifacts: nextEquipped,
  };

  return persistProfileChanges(updatedProfile, {
    equippedArtifacts: nextEquipped,
  });
}

export async function purchaseAvatar(
  uid: string,
  avatarId: string
): Promise<UserProfile> {
  const avatar = AVATARS.find((a) => a.id === avatarId);
  if (!avatar) {
    throw new Error("El avatar seleccionado no existe.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const unlocked = current.unlockedAvatars ?? [DEFAULT_FREE_AVATAR_ID];
  if (isAvatarUnlocked(avatarId, unlocked)) {
    throw new Error("Este avatar ya está desbloqueado.");
  }

  if (current.coins < avatar.price) {
    throw new Error(
      `Necesitas ${avatar.price} Xela Coins para desbloquear este avatar.`
    );
  }

  const nextCoins = current.coins - avatar.price;
  const nextUnlockedAvatars = Array.from(
    new Set([DEFAULT_FREE_AVATAR_ID, ...unlocked, avatarId])
  );

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    unlockedAvatars: nextUnlockedAvatars,
    avatarId,
  };

  return persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      unlockedAvatars: nextUnlockedAvatars,
      avatarId,
    },
    { coins: -avatar.price }
  );
}

export async function upgradeFighterStat(
  uid: string,
  fighterId: string,
  stat: FighterUpgradeStat
): Promise<UserProfile> {
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const currentLevels = getFighterUpgradeLevels(fighterId, current);
  const currentLevel = currentLevels[stat];
  const cost = getNextUpgradeCost(currentLevel);

  if (cost === null) {
    throw new Error("Esta estadística ya está al nivel máximo (5).");
  }

  if (current.coins < cost) {
    throw new Error(`Necesitas ${cost} Xela Coins para mejorar esta estadística.`);
  }

  const nextLevels = {
    ...currentLevels,
    [stat]: currentLevel + 1,
  };

  const nextUpgradesMap = {
    ...(current.fighterUpgrades ?? {}),
    [fighterId]: nextLevels,
  };

  const localMap = getLocalFighterUpgrades();
  saveLocalFighterUpgrades({
    ...localMap,
    [fighterId]: nextLevels,
  });

  const nextCoins = current.coins - cost;
  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    fighterUpgrades: nextUpgradesMap,
  };

  return persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      fighterUpgrades: nextUpgradesMap,
    },
    { coins: -cost }
  );
}

export async function unlockSkinWithCoins(
  uid: string,
  skinId: string
): Promise<UserProfile> {
  const skin = FIGHTER_SKINS.find((s) => s.id === skinId);
  if (!skin || !skin.priceCoins) {
    throw new Error("Esta skin no está disponible para compra con monedas.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const unlocked = Array.from(
    new Set([...(current.unlockedSkins ?? []), ...getLocalUnlockedSkins()])
  );
  if (unlocked.includes(skinId)) {
    throw new Error("Ya tienes esta skin desbloqueada.");
  }

  if (current.coins < skin.priceCoins) {
    throw new Error(`Necesitas ${skin.priceCoins} monedas para desbloquear esta skin.`);
  }

  const nextUnlocked = [...unlocked, skinId];
  const nextEquipped = {
    ...getLocalEquippedSkins(),
    ...(current.equippedSkins ?? {}),
    [skin.fighterId]: skinId,
  };
  const nextCoins = current.coins - skin.priceCoins;

  saveLocalUnlockedSkins(nextUnlocked);
  saveLocalEquippedSkins(nextEquipped);

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    unlockedSkins: nextUnlocked,
    equippedSkins: nextEquipped,
  };

  return persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      unlockedSkins: nextUnlocked,
      equippedSkins: nextEquipped,
    },
    { coins: -skin.priceCoins }
  );
}

export async function equipFighterSkin(
  uid: string,
  fighterId: string,
  skinId: string
): Promise<UserProfile> {
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const nextEquipped = {
    ...getLocalEquippedSkins(),
    ...(current.equippedSkins ?? {}),
    [fighterId]: skinId,
  };
  saveLocalEquippedSkins(nextEquipped);

  const updatedProfile: UserProfile = {
    ...current,
    equippedSkins: nextEquipped,
  };

  return persistProfileChanges(updatedProfile, {
    equippedSkins: nextEquipped,
  });
}

export async function getGlobalRanking(maxResults = 50): Promise<UserProfile[]> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return [];
  }

  await ensureFirebasePersistence();
  const usersRef = collection(db, USERS_COLLECTION);
  const q = query(
    usersRef,
    orderBy("rankingPoints", "desc"),
    limit(maxResults)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) =>
    normalizeUserProfile({
      ...(d.data() as Partial<UserProfile>),
      uid: d.id,
    })
  );
}

export async function acceptLegalTerms(uid?: string): Promise<UserProfile | null> {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(LEGAL_ACCEPTED_KEY, "true");
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  if (!uid) return null;

  const current = getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) return null;

  const updatedProfile: UserProfile = {
    ...current,
    legalAccepted: true,
  };

  return persistProfileChanges(updatedProfile, {
    legalAccepted: true,
  });
}

function parseReleaseNotes(raw: unknown, fallbackChangelog?: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  const text =
    typeof raw === "string" && raw.trim()
      ? raw
      : typeof fallbackChangelog === "string"
        ? fallbackChangelog
        : "";
  if (!text.trim()) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
}

export async function getRemoteAppUpdateConfig(): Promise<AppUpdateConfig | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return null;
  }

  try {
    await ensureFirebasePersistence();
    const ref = doc(db, "apps_config", "duelo_extremo");
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;

    const data = snap.data() as Record<string, unknown>;
    if (!data.latestVersion || !data.apkUrl) return null;

    const changelog = typeof data.changelog === "string" ? data.changelog : "";
    const releaseNotes = parseReleaseNotes(data.releaseNotes, changelog);
    const forceWinterEvent = Boolean(data.forceWinterEvent ?? false);
    setRemoteForceWinterEvent(forceWinterEvent);

    return {
      latestVersion: String(data.latestVersion).trim(),
      apkUrl: String(data.apkUrl).trim(),
      forceUpdate: Boolean(data.forceUpdate ?? false),
      releaseNotes,
      changelog,
      forceWinterEvent,
    };
  } catch {
    return null;
  }
}

export function getLocalClaimedGifts(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLAIMED_GIFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function saveLocalClaimedGifts(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CLAIMED_GIFTS_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignorar errores de cuota
  }
}

export function getLocalWinterTreeClaimed(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WINTER_TREE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export async function claimWinterTreeGift(uid: string): Promise<{
  rewardCoins: number;
  updatedProfile: UserProfile;
}> {
  const todayKey = getWinterDateKey();
  const localClaimed = getLocalWinterTreeClaimed();
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const merged = Array.from(
    new Set([...localClaimed, ...(current.winterTreeClaimed ?? [])])
  );
  if (merged.includes(todayKey)) {
    throw new Error("Ya reclamaste el regalo de hoy bajo el árbol.");
  }

  const tiers = [150, 200, 250, 350, 500];
  const rewardCoins = tiers[Math.floor(Math.random() * tiers.length)] ?? 200;
  const nextClaimed = [...merged, todayKey];

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        WINTER_TREE_STORAGE_KEY,
        JSON.stringify(nextClaimed)
      );
    } catch {
      // Ignorar
    }
  }

  const nextCoins = current.coins + rewardCoins;
  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    winterTreeClaimed: nextClaimed,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    { coins: nextCoins, winterTreeClaimed: nextClaimed },
    { coins: rewardCoins }
  );

  return { rewardCoins, updatedProfile: persisted };
}

export async function completeWinterRunnerMatch(params: {
  uid: string;
  distance: number;
  obstaclesCleared: number;
  boxesCaught: number;
}): Promise<{
  rankPointsEarned: number;
  addedPendingGifts: number;
  totalPendingGifts: number;
  wasRewardedRun: boolean;
  nextUnlockCost: number;
  updatedProfile: UserProfile;
}> {
  const { uid, distance, obstaclesCleared, boxesCaught } = params;
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const rankPointsEarned = calculateWinterRunnerRankPoints({
    distance,
    obstaclesCleared,
    boxesCaught,
  });

  const progress = getWinterRunnerProgress(current);
  const wasRewardedRun = progress.dailyRewardRuns < MAX_DAILY_WINTER_RUNS;
  const safeCaught = Math.min(MAX_GIFTS_PER_RUN, Math.max(0, Math.floor(boxesCaught)));
  const addedPendingGifts = wasRewardedRun ? safeCaught : 0;
  const totalPendingGifts = wasRewardedRun
    ? Math.min(MAX_GIFTS_PER_RUN, progress.pendingGifts + addedPendingGifts)
    : progress.pendingGifts;
  const nextBestScore = Math.max(progress.bestScore, Math.round(distance));

  const nextProgress = {
    date: progress.date,
    dailyRewardRuns: progress.dailyRewardRuns,
    bestScore: nextBestScore,
    pendingGifts: totalPendingGifts,
    unlockCount: progress.unlockCount,
  };
  saveLocalWinterRunnerProgress(nextProgress);

  const nextRank = (current.rankingPoints ?? 1000) + rankPointsEarned;

  const updatedProfile: UserProfile = {
    ...current,
    rankingPoints: nextRank,
    points: nextRank,
    winterEventProgress: nextProgress,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    {
      rankingPoints: nextRank,
      points: nextRank,
      winterEventProgress: nextProgress,
    },
    { rankingPoints: rankPointsEarned }
  );

  return {
    rankPointsEarned,
    addedPendingGifts,
    totalPendingGifts,
    wasRewardedRun,
    nextUnlockCost: getNextGiftUnlockCost(progress.unlockCount),
    updatedProfile: persisted,
  };
}

export async function unlockWinterRunnerGifts(uid: string): Promise<{
  unlockCost: number;
  totalCoinsWon: number;
  netCoinsDelta: number;
  rewards: WinterBoxRewardResult[];
  updatedProfile: UserProfile;
}> {
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const progress = getWinterRunnerProgress(current);
  const giftsToOpen = Math.min(MAX_GIFTS_PER_RUN, Math.max(0, progress.pendingGifts));
  if (giftsToOpen <= 0) {
    throw new Error("No tienes regalos pendientes por desbloquear.");
  }

  const unlockCost = getNextGiftUnlockCost(progress.unlockCount);
  if (current.coins < unlockCost) {
    throw new Error(
      `Saldo insuficiente: necesitas ${unlockCost.toLocaleString("es-MX")} Coins y tienes ${current.coins.toLocaleString("es-MX")}.`
    );
  }

  const ownedAvatars = new Set(current.unlockedAvatars ?? [DEFAULT_FREE_AVATAR_ID]);
  const ownedSkins = new Set([
    ...(current.unlockedSkins ?? []),
    ...getLocalUnlockedSkins(),
  ]);
  const rewards: WinterBoxRewardResult[] = [];
  let totalCoinsWon = 0;

  for (let i = 0; i < giftsToOpen; i++) {
    const res = rollWinterBoxReward(ownedAvatars, ownedSkins);
    rewards.push(res);
    totalCoinsWon += res.coinsAwarded;
  }

  const nextUnlockCount = progress.unlockCount + 1;
  const nextDailyRuns = Math.min(
    MAX_DAILY_WINTER_RUNS,
    progress.dailyRewardRuns + 1
  );
  const nextProgress = {
    date: progress.date,
    dailyRewardRuns: nextDailyRuns,
    bestScore: progress.bestScore,
    pendingGifts: 0,
    unlockCount: nextUnlockCount,
  };
  saveLocalWinterRunnerProgress(nextProgress);

  const netCoinsDelta = totalCoinsWon - unlockCost;
  const nextCoins = Math.max(0, current.coins + netCoinsDelta);
  const nextAvatars = Array.from(ownedAvatars);
  const nextSkins = Array.from(ownedSkins);
  saveLocalUnlockedSkins(nextSkins);

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    unlockedAvatars: nextAvatars,
    unlockedSkins: nextSkins,
    winterEventProgress: nextProgress,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      unlockedAvatars: nextAvatars,
      unlockedSkins: nextSkins,
      winterEventProgress: nextProgress,
    },
    { coins: netCoinsDelta }
  );

  return {
    unlockCost,
    totalCoinsWon,
    netCoinsDelta,
    rewards,
    updatedProfile: persisted,
  };
}

export function isLocalNewYear2027Claimed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(NEW_YEAR_2027_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export async function claimNewYear2027Gift(uid: string): Promise<{
  coinsAwarded: number;
  unlockedAvatarName: string;
  updatedProfile: UserProfile;
}> {
  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  if (isLocalNewYear2027Claimed() || current.newYear2027Claimed) {
    throw new Error("Ya canjeaste tu regalo de Año Nuevo 2027.");
  }

  const unlocked = new Set(current.unlockedAvatars ?? [DEFAULT_FREE_AVATAR_ID]);
  const lockedPool = AVATARS.filter((a) => !unlocked.has(a.id));
  const chosenAvatar =
    (lockedPool.length > 0
      ? lockedPool[Math.floor(Math.random() * lockedPool.length)]
      : AVATARS[Math.floor(Math.random() * AVATARS.length)]) ?? AVATARS[0];

  unlocked.add(chosenAvatar.id);
  const nextAvatars = Array.from(unlocked);
  const coinsAwarded = 2000;
  const nextCoins = current.coins + coinsAwarded;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(NEW_YEAR_2027_STORAGE_KEY, "1");
    } catch {
      // Ignorar
    }
  }

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    unlockedAvatars: nextAvatars,
    newYear2027Claimed: true,
  };

  const persisted = await persistProfileChanges(
    updatedProfile,
    {
      coins: nextCoins,
      unlockedAvatars: nextAvatars,
      newYear2027Claimed: true,
    },
    { coins: coinsAwarded }
  );

  return {
    coinsAwarded,
    unlockedAvatarName: chosenAvatar.name,
    updatedProfile: persisted,
  };
}

export async function getGlobalAnnouncements(): Promise<GlobalAnnouncement[]> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return [];
  }

  const results: GlobalAnnouncement[] = [];
  const seenIds = new Set<string>();

  try {
    await ensureFirebasePersistence();

    const snap = await getDocs(collection(db, "global_announcements"));
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      if (data.active === false) return;
      const id = String(data.id ?? d.id).trim();
      const title = String(data.title ?? "").trim();
      const body = String(data.body ?? "").trim();
      const rewardCoins = Math.max(0, Math.round(Number(data.rewardCoins ?? 0) || 0));
      if (!id || (!title && !body)) return;
      seenIds.add(id);
      results.push({ id, title, body, rewardCoins, active: true });
    });

    const cfgSnap = await getDoc(doc(db, "apps_config", "duelo_extremo"));
    if (cfgSnap.exists()) {
      const cfg = cfgSnap.data() as Record<string, unknown>;
      if (cfg.announcementTitle || cfg.announcementBody) {
        const id = String(cfg.announcementId ?? "config_global_msg").trim();
        if (!seenIds.has(id) && cfg.announcementActive !== false) {
          seenIds.add(id);
          results.push({
            id,
            title: String(cfg.announcementTitle ?? "Aviso Xela").trim(),
            body: String(cfg.announcementBody ?? "").trim(),
            rewardCoins: Math.max(
              0,
              Math.round(Number(cfg.announcementRewardCoins ?? 0) || 0)
            ),
            active: true,
          });
        }
      }
    }
  } catch {
    return results;
  }

  return results;
}

export async function claimAnnouncementGift(
  uid: string,
  announcement: GlobalAnnouncement
): Promise<UserProfile> {
  if (announcement.rewardCoins <= 0) {
    throw new Error("Este anuncio no incluye monedas para reclamar.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const localClaimed = getLocalClaimedGifts();
  const profileClaimed = current.claimedGifts ?? [];
  const mergedClaimed = Array.from(new Set([...localClaimed, ...profileClaimed]));

  if (mergedClaimed.includes(announcement.id)) {
    throw new Error("Ya reclamaste este regalo anteriormente.");
  }

  const nextClaimed = [...mergedClaimed, announcement.id];
  const nextCoins = current.coins + announcement.rewardCoins;

  saveLocalClaimedGifts(nextClaimed);

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    claimedGifts: nextClaimed,
  };

  saveCachedUserProfile(updatedProfile);
  saveCachedSession(updatedProfile);

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return persistProfileChanges(
      updatedProfile,
      { coins: nextCoins, claimedGifts: nextClaimed },
      { coins: announcement.rewardCoins }
    );
  }

  try {
    await ensureFirebasePersistence();
    await setDoc(
      doc(db, USERS_COLLECTION, uid),
      {
        coins: increment(announcement.rewardCoins),
        claimedGifts: arrayUnion(announcement.id),
      },
      { merge: true }
    );
  } catch {
    return persistProfileChanges(
      updatedProfile,
      { coins: nextCoins, claimedGifts: nextClaimed },
      { coins: announcement.rewardCoins }
    );
  }

  return updatedProfile;
}

const CLAIMED_PLAYER_GIFTS_KEY = "xela_claimed_player_gifts";

export function getLocalClaimedPlayerGifts(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLAIMED_PLAYER_GIFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function saveLocalClaimedPlayerGifts(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CLAIMED_PLAYER_GIFTS_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignorar
  }
}

export async function getPendingPlayerGifts(uid: string): Promise<PlayerGift[]> {
  if (!uid || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return [];
  }

  const localClaimed = new Set(getLocalClaimedPlayerGifts());
  const results: PlayerGift[] = [];
  const seen = new Set<string>();

  const parseGiftDoc = (
    id: string,
    source: PlayerGift["source"],
    data: Record<string, unknown>
  ) => {
    if (data.claimed === true || localClaimed.has(id) || seen.has(id)) return;
    const title = String(data.title ?? "¡Regalo Especial!").trim();
    const message = String(data.message ?? "").trim();
    const rewardCoins = Math.max(0, Math.round(Number(data.rewardCoins ?? 0) || 0));
    const rewardIcons = Array.isArray(data.rewardIcons)
      ? data.rewardIcons.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
    seen.add(id);
    results.push({
      id,
      source,
      title,
      message,
      rewardCoins,
      rewardIcons,
      claimed: false,
    });
  };

  try {
    await ensureFirebasePersistence();

    const userGiftsSnap = await getDocs(
      collection(db, USERS_COLLECTION, uid, "gifts")
    );
    userGiftsSnap.forEach((d) =>
      parseGiftDoc(d.id, "user_gifts", d.data() as Record<string, unknown>)
    );

    const globalPlayerGiftsSnap = await getDocs(
      query(collection(db, "player_gifts"), where("targetUid", "==", uid))
    );
    globalPlayerGiftsSnap.forEach((d) =>
      parseGiftDoc(d.id, "player_gifts", d.data() as Record<string, unknown>)
    );
  } catch {
    return results;
  }

  return results;
}

export async function claimPlayerGift(
  uid: string,
  gift: PlayerGift
): Promise<UserProfile> {
  const localClaimed = getLocalClaimedPlayerGifts();
  if (gift.claimed || localClaimed.includes(gift.id)) {
    throw new Error("Este regalo ya fue reclamado.");
  }

  const current =
    getCachedUserProfile(uid) ?? (await getUserProfile(uid));
  if (!current) {
    throw new Error("No se encontró el perfil del usuario.");
  }

  const nextCoins = current.coins + gift.rewardCoins;
  const nextAvatars = Array.from(
    new Set([...(current.unlockedAvatars ?? []), ...gift.rewardIcons])
  );
  const nextClaimed = Array.from(new Set([...localClaimed, gift.id]));

  saveLocalClaimedPlayerGifts(nextClaimed);

  const updatedProfile: UserProfile = {
    ...current,
    coins: nextCoins,
    unlockedAvatars: nextAvatars,
  };

  saveCachedUserProfile(updatedProfile);
  saveCachedSession(updatedProfile);

  try {
    await ensureFirebasePersistence();

    const userUpdates: Record<string, unknown> = {};
    if (gift.rewardCoins > 0) {
      userUpdates.coins = increment(gift.rewardCoins);
    }
    if (gift.rewardIcons.length > 0) {
      userUpdates.unlockedAvatars = arrayUnion(...gift.rewardIcons);
    }
    if (Object.keys(userUpdates).length > 0) {
      await setDoc(doc(db, USERS_COLLECTION, uid), userUpdates, { merge: true });
    }

    const giftRef =
      gift.source === "user_gifts"
        ? doc(db, USERS_COLLECTION, uid, "gifts", gift.id)
        : doc(db, "player_gifts", gift.id);
    await setDoc(
      giftRef,
      { claimed: true, claimedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    return persistProfileChanges(
      updatedProfile,
      { coins: nextCoins, unlockedAvatars: nextAvatars },
      gift.rewardCoins > 0 ? { coins: gift.rewardCoins } : undefined
    );
  }

  return updatedProfile;
}
