const FORCE_WINTER_STORAGE_KEY = "xela_force_winter_event";

let memoryForceWinterEvent: boolean | null = null;

export function setRemoteForceWinterEvent(force: boolean): void {
  memoryForceWinterEvent = force;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FORCE_WINTER_STORAGE_KEY, force ? "1" : "0");
    } catch {
      // Ignorar errores de almacenamiento
    }
  }
}

function getRemoteForceWinterEvent(): boolean {
  if (memoryForceWinterEvent !== null) return memoryForceWinterEvent;
  if (typeof window !== "undefined") {
    try {
      return window.localStorage.getItem(FORCE_WINTER_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Retorna true automáticamente del 4 al 31 de diciembre (inclusive),
 * o si `apps_config/duelo_extremo.forceWinterEvent === true`.
 * A partir del 1 de enero vuelve a false automáticamente.
 */
export function isWinterEventActive(now: Date = new Date()): boolean {
  if (getRemoteForceWinterEvent()) return true;
  const month = now.getMonth(); // 0 = enero, 11 = diciembre
  const day = now.getDate();
  return month === 11 && day >= 4 && day <= 31;
}

/**
 * Retorna true automáticamente del 1 al 5 de enero de 2027 (inclusive)
 * para el regalo automático de Año Nuevo 2027.
 */
export function isNewYearPromoActive(now: Date = new Date()): boolean {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  return year === 2027 && month === 0 && day >= 1 && day <= 5;
}

export const CHRISTMAS_PROMO_IMAGE_PATH = "/logo/christmas-promo.svg";

/**
 * Devuelve la ruta de imagen/isotipo promocional activa según la fecha:
 * - Del 4 al 31 de diciembre (o `forceWinterEvent`): imagen navideña.
 * - A partir del 1 de enero: imagen normal del juego.
 */
export function getActiveGamePromoImage(now: Date = new Date()): string {
  return isWinterEventActive(now)
    ? CHRISTMAS_PROMO_IMAGE_PATH
    : "/logo/xela-logo.svg";
}

/**
 * Devuelve la fecha local en formato YYYY-MM-DD.
 */
export function getWinterDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
