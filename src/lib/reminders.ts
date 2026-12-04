import type { UserProfile } from "@/types";
import { getDailyStreakStatus } from "@/lib/firestore";

const REMINDER_STORAGE_KEY = "xela_last_reminder_date";

const STREAK_WARNING_MESSAGES = [
  "Parece que la racha se está acabando. ¡Reclama o juega hoy!",
  "Juega hoy, no te quedes sin tu victoria y mantén tu racha viva.",
];

const DAILY_INVITE_MESSAGES = [
  "Hoy es un buen día para unas peleas, ¿No crees? 🤠",
  "¡La arena te espera! Demuestra quién manda hoy.",
  "¿Listo para sumar puntos de Rank y monedas? ¡A combatir! 🔥",
];

export interface LobbyReminderInfo {
  isStreakAtRisk: boolean;
  headline: string;
  message: string;
}

/**
 * Evalúa el estado de la racha del jugador y genera el aviso de racha por vencer
 * o un recordatorio aleatorio diario para el lobby y notificaciones locales.
 */
export function getLobbyReminder(profile: UserProfile | null): LobbyReminderInfo {
  const streak = getDailyStreakStatus(profile, Date.now());
  const hasActiveStreak =
    streak.currentDisplayStreak > 0 || (profile?.winStreak ?? 0) > 0;
  const isStreakAtRisk = hasActiveStreak && streak.canClaim;

  if (isStreakAtRisk) {
    const idx = new Date().getDate() % STREAK_WARNING_MESSAGES.length;
    return {
      isStreakAtRisk: true,
      headline: "¡Racha por vencer!",
      message: STREAK_WARNING_MESSAGES[idx],
    };
  }

  const idx = new Date().getDate() % DAILY_INVITE_MESSAGES.length;
  return {
    isStreakAtRisk: false,
    headline: "Recordatorio de Arena",
    message: DAILY_INVITE_MESSAGES[idx],
  };
}

/**
 * Dispara una notificación local del navegador/WebView una vez al día si el usuario
 * otorgó permiso (`POST_NOTIFICATIONS` / Notification API).
 */
export function triggerDailyLocalReminderIfPermitted(
  profile: UserProfile | null
): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const today = new Date().toISOString().slice(0, 10);
  try {
    if (window.localStorage.getItem(REMINDER_STORAGE_KEY) === today) return;
    const info = getLobbyReminder(profile);
    new Notification(`Duelo Extremo • ${info.headline}`, {
      body: info.message,
      icon: "/logo/xela-logo.svg",
    });
    window.localStorage.setItem(REMINDER_STORAGE_KEY, today);
  } catch {
    // Ignorar en entornos sin soporte de Notification constructor
  }
}
