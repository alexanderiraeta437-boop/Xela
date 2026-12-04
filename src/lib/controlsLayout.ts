export interface ControlGroupLayout {
  x: number; // desplazamiento horizontal en px (-140 a 140)
  y: number; // desplazamiento vertical en px (-140 a 80)
  scale: number; // escala de 0.8 (80%) a 1.3 (130%)
}

export interface ControlsLayout {
  dpad: ControlGroupLayout;
  actions: ControlGroupLayout;
}

export const CONTROLS_LAYOUT_STORAGE_KEY = "xela_controls_layout";

export const DEFAULT_CONTROLS_LAYOUT: ControlsLayout = {
  dpad: { x: 0, y: 0, scale: 1 },
  actions: { x: 0, y: 0, scale: 1 },
};

function clampGroup(raw?: Partial<ControlGroupLayout> | null): ControlGroupLayout {
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const parsed = typeof v === "number" && Number.isFinite(v) ? v : fallback;
    return Math.min(max, Math.max(min, parsed));
  };
  return {
    x: Math.round(num(raw?.x, 0, -140, 140)),
    y: Math.round(num(raw?.y, 0, -140, 80)),
    scale: Number(num(raw?.scale, 1, 0.8, 1.3).toFixed(2)),
  };
}

export function getControlsLayout(): ControlsLayout {
  if (typeof window === "undefined") {
    return {
      dpad: { ...DEFAULT_CONTROLS_LAYOUT.dpad },
      actions: { ...DEFAULT_CONTROLS_LAYOUT.actions },
    };
  }
  try {
    const raw = window.localStorage.getItem(CONTROLS_LAYOUT_STORAGE_KEY);
    if (!raw) {
      return {
        dpad: { ...DEFAULT_CONTROLS_LAYOUT.dpad },
        actions: { ...DEFAULT_CONTROLS_LAYOUT.actions },
      };
    }
    const parsed = JSON.parse(raw) as Partial<ControlsLayout>;
    return {
      dpad: clampGroup(parsed.dpad),
      actions: clampGroup(parsed.actions),
    };
  } catch {
    return {
      dpad: { ...DEFAULT_CONTROLS_LAYOUT.dpad },
      actions: { ...DEFAULT_CONTROLS_LAYOUT.actions },
    };
  }
}

export function saveControlsLayout(layout: ControlsLayout): ControlsLayout {
  const normalized: ControlsLayout = {
    dpad: clampGroup(layout.dpad),
    actions: clampGroup(layout.actions),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        CONTROLS_LAYOUT_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    } catch {
      // Ignorar errores de cuota
    }
  }
  return normalized;
}

export function resetControlsLayout(): ControlsLayout {
  return saveControlsLayout({
    dpad: { ...DEFAULT_CONTROLS_LAYOUT.dpad },
    actions: { ...DEFAULT_CONTROLS_LAYOUT.actions },
  });
}
