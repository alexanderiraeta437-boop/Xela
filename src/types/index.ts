import type { Timestamp } from "firebase/firestore";

/**
 * Estadísticas base de un luchador en Xela.
 */
export interface FighterStats {
  hp: number;
  speed: number;
  power: number;
  defense: number;
}

/**
 * Nombres de los movimientos de combate de un luchador.
 */
export interface FighterMoves {
  light: string;
  heavy: string;
  special: string;
  block: string;
}

/**
 * Definición completa de un personaje jugable.
 */
export interface Fighter {
  id: string;
  name: string;
  title: string;
  description: string;
  themeColor: string;
  unlockCondition: string; // "default" | "wins:<n>"
  stats: FighterStats;
  moves: FighterMoves;
  specialName: string;
  specialDescription: string;
}

/**
 * Ranura de artefacto de combate.
 */
export type ArtifactSlot = "weapon" | "accessory";

/**
 * Bonificadores porcentuales reales en combate otorgados por un artefacto (+6% a +12%).
 */
export interface ArtifactStatsBoost {
  damagePct?: number;
  defensePct?: number;
  speedPct?: number;
  energyGainPct?: number;
}

/**
 * Artefacto exclusivo de un luchador en la tienda de Xela.
 */
export interface Artifact {
  id: string;
  fighterId: string;
  name: string;
  slot: ArtifactSlot;
  description: string;
  price: number;
  boosts: ArtifactStatsBoost;
  boostLabel: string;
  accentColor: string;
}

export interface FighterUpgradeLevels {
  power: number;
  speed: number;
  hp: number;
}

export type FighterUpgradeStat = keyof FighterUpgradeLevels;

/**
 * Documento de usuario almacenado en Firestore (colección `users/{uid}`)
 * y cacheado localmente bajo `xela_cached_session`.
 */
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarId: string;
  level: number;
  wins: number;
  losses: number;
  winStreak: number;
  unlockedFighters: string[];
  rankingPoints: number;
  points?: number;
  coins: number;
  loginStreak: number;
  streak: number;
  lastClaimDate: string;
  lastClaimTimestamp: number | null;
  ownedArtifacts: string[];
  inventory: string[];
  equippedArtifacts: Record<string, string[]>;
  fighterUpgrades?: Record<string, FighterUpgradeLevels>;
  claimedGifts?: string[];
  winterTreeClaimed?: string[];
  winterEventProgress?: {
    date: string;
    dailyRewardRuns: number;
    bestScore?: number;
    pendingGifts?: number;
    unlockCount?: number;
  };
  unlockedSkins?: string[];
  equippedSkins?: Record<string, string>;
  newYear2027Claimed?: boolean;
  unlockedAvatars: string[];
  legalAccepted: boolean;
  createdAt: Timestamp | number | null;
  lastLogin: Timestamp | number | null;
}

/**
 * Configuración remota de actualización de APK en Firestore (`apps_config/duelo_extremo`).
 */
export interface AppUpdateConfig {
  latestVersion: string;
  apkUrl: string;
  forceUpdate: boolean;
  releaseNotes: string[];
  changelog?: string;
  forceWinterEvent?: boolean;
}

/**
 * Mensaje global remoto o regalo de monedas del desarrollador.
 */
export interface GlobalAnnouncement {
  id: string;
  title: string;
  body: string;
  rewardCoins: number;
  active?: boolean;
}

/**
 * Estados posibles de una sala multijugador en Realtime Database.
 */
export type RoomStatus = "waiting" | "ready" | "fighting" | "finished";

/**
 * Estado en tiempo real de un jugador dentro de una sala de combate.
 */
export interface PlayerCombatSync {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  energy: number;
  facing: 1 | -1;
  action: CombatAction;
  actionSeq: number;
  hitSeq: number;
  round?: number;
  equippedArtifacts?: string[];
  fighterUpgrades?: FighterUpgradeLevels;
  skinId?: string;
  damageTaken?: number;
  updatedAt: number;
}

/**
 * Estructura de una sala en Realtime Database (`rooms/{roomCode}`).
 */
export interface RoomData {
  host: string;
  hostName?: string;
  hostAvatar?: string;
  guest: string | null;
  guestName?: string | null;
  guestAvatar?: string | null;
  status: RoomStatus;
  hostFighter: string;
  guestFighter: string | null;
  hostReady: boolean;
  guestReady: boolean;
  winnerUid?: string | null;
  createdAt: number;
  combat?: {
    host?: PlayerCombatSync;
    guest?: PlayerCombatSync;
    roundTimer?: number;
    startedAt?: number;
    roundResult?: {
      round: number;
      winnerRole: "host" | "guest";
      reason: string;
      hostWins: number;
      guestWins: number;
      updatedAt: number;
    };
  };
}

/**
 * Acciones posibles de un luchador en Phaser.
 */
export type CombatAction =
  | "idle"
  | "walk"
  | "jump"
  | "light"
  | "heavy"
  | "special"
  | "block"
  | "hit"
  | "ko";

/**
 * Niveles de dificultad de la IA.
 */
export type AIDifficulty = "easy" | "medium" | "hard";

/**
 * Modo de combate.
 */
export type FightMode = "ai" | "multiplayer";

/**
 * Resultado de un combate para actualizar estadísticas y mostrar en pantalla.
 */
export interface MatchResult {
  won: boolean;
  mode: FightMode;
  difficulty?: AIDifficulty;
  playerFighterId: string;
  opponentFighterId: string;
  opponentName: string;
  pointsDelta: number;
  coinsEarned: number;
  newlyUnlockedFighters: string[];
  remainingHp: number;
  durationSeconds: number;
  playerRoundsWon: number;
  opponentRoundsWon: number;
}

/**
 * Regalo o mensaje personalizado enviado a un jugador específico en Firestore.
 */
export interface PlayerGift {
  id: string;
  source: "user_gifts" | "player_gifts";
  title: string;
  message: string;
  rewardCoins: number;
  rewardIcons: string[];
  claimed: boolean;
}
