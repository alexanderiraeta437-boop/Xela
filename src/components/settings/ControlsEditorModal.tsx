"use client";

import React, { useRef, useState } from "react";
import {
  X,
  RotateCcw,
  Save,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Shield,
  Swords,
  Zap,
  Move,
} from "lucide-react";
import {
  getControlsLayout,
  resetControlsLayout,
  saveControlsLayout,
  type ControlsLayout,
} from "@/lib/controlsLayout";
import { cn } from "@/lib/utils";

interface ControlsEditorModalProps {
  open: boolean;
  onClose: () => void;
}

type GroupKey = "dpad" | "actions";

export function ControlsEditorModal({ open, onClose }: ControlsEditorModalProps) {
  const [layout, setLayout] = useState<ControlsLayout>(() => getControlsLayout());
  const [activeGroup, setActiveGroup] = useState<GroupKey>("dpad");
  const [savedFeedback, setSavedFeedback] = useState(false);

  const dragRef = useRef<{
    group: GroupKey;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  if (!open) return null;

  const current = layout[activeGroup];

  const updateActive = (patch: Partial<{ x: number; y: number; scale: number }>) => {
    setSavedFeedback(false);
    setLayout((prev) => ({
      ...prev,
      [activeGroup]: {
        ...prev[activeGroup],
        ...patch,
      },
    }));
  };

  const handlePointerDown = (
    group: GroupKey,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveGroup(group);
    dragRef.current = {
      group,
      startX: e.clientX,
      startY: e.clientY,
      originX: layout[group].x,
      originY: layout[group].y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextX = Math.min(140, Math.max(-140, Math.round(drag.originX + dx)));
    const nextY = Math.min(80, Math.max(-140, Math.round(drag.originY + dy)));
    setSavedFeedback(false);
    setLayout((prev) => ({
      ...prev,
      [drag.group]: {
        ...prev[drag.group],
        x: nextX,
        y: nextY,
      },
    }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleReset = () => {
    const reset = resetControlsLayout();
    setLayout(reset);
    setSavedFeedback(false);
  };

  const handleSave = () => {
    const saved = saveControlsLayout(layout);
    setLayout(saved);
    setSavedFeedback(true);
  };

  return (
    <div
      className="fixed inset-0 z-[1001] flex items-center justify-center bg-black/85 p-2 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#0A0E17] p-3 sm:p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Move className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wide text-white">
              Editor de Controles Táctiles
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de controles"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Vista previa de la Arena con botones arrastrables */}
        <div className="relative mt-3 h-56 sm:h-64 w-full overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-[#070b16] via-[#0b1122] to-[#05070d]">
          <div className="pointer-events-none absolute inset-x-0 bottom-10 h-px bg-cyan-400/35" />
          <div className="pointer-events-none absolute inset-x-0 top-2 text-center text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            Arrastra la cruceta o los botones de ataque para posicionarlos
          </div>

          {/* Cruceta izquierda arrastrable */}
          <div
            onPointerDown={(e) => handlePointerDown("dpad", e)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              transform: `translate(${layout.dpad.x}px, ${layout.dpad.y}px) scale(${layout.dpad.scale})`,
              transformOrigin: "bottom left",
            }}
            className={cn(
              "absolute bottom-3 left-4 cursor-grab active:cursor-grabbing touch-none grid grid-cols-3 grid-rows-2 items-center justify-items-center gap-1 rounded-2xl border p-1.5 backdrop-blur-sm",
              activeGroup === "dpad"
                ? "border-cyan-400 bg-cyan-500/15 shadow-[0_0_14px_rgba(34,211,238,0.35)]"
                : "border-white/20 bg-black/50"
            )}
          >
            <div />
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-900/90">
              <ArrowUp className="h-4 w-4 text-cyan-300" />
            </div>
            <div />
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-900/90">
              <ArrowLeft className="h-4 w-4 text-white" />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-900/90">
              <Shield className="h-4 w-4 text-cyan-300" />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-900/90">
              <ArrowRight className="h-4 w-4 text-white" />
            </div>
          </div>

          {/* Botones de acción derecha arrastrables */}
          <div
            onPointerDown={(e) => handlePointerDown("actions", e)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              transform: `translate(${layout.actions.x}px, ${layout.actions.y}px) scale(${layout.actions.scale})`,
              transformOrigin: "bottom right",
            }}
            className={cn(
              "absolute bottom-3 right-4 cursor-grab active:cursor-grabbing touch-none flex flex-col items-end gap-1.5 rounded-2xl border p-1.5",
              activeGroup === "actions"
                ? "border-amber-400 bg-amber-500/15 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
                : "border-white/20 bg-black/50"
            )}
          >
            <div className="flex h-8 w-16 items-center justify-center rounded-full border border-cyan-400/40 bg-zinc-900/90 text-[10px] font-bold text-cyan-200">
              Salto
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-zinc-900/90 text-[9px] font-bold text-white">
                <Swords className="h-3.5 w-3.5 text-cyan-300" />
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/50 bg-zinc-900/90 text-[9px] font-bold text-amber-200">
                <Swords className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-300 bg-gradient-to-br from-[#FF1E42] to-[#F59E0B] text-[9px] font-black text-white">
                <Zap className="h-4 w-4" />
              </div>
            </div>
          </div>
        </div>

        {/* Controles de ajuste fino (Grupo activo, X, Y, Escala 80%-130%) */}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveGroup("dpad")}
              className={cn(
                "flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                activeGroup === "dpad"
                  ? "border-cyan-400 bg-cyan-400/20 text-cyan-200"
                  : "border-white/10 bg-zinc-900 text-zinc-400"
              )}
            >
              Cruceta Izquierda
            </button>
            <button
              type="button"
              onClick={() => setActiveGroup("actions")}
              className={cn(
                "flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                activeGroup === "actions"
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-white/10 bg-zinc-900 text-zinc-400"
              )}
            >
              Botones de Ataque
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/45 px-3 py-2">
            <span className="text-xs font-bold text-zinc-300 whitespace-nowrap">
              Escala: {Math.round(current.scale * 100)}%
            </span>
            <input
              type="range"
              min={80}
              max={130}
              step={5}
              value={Math.round(current.scale * 100)}
              onChange={(e) =>
                updateActive({ scale: Number(e.target.value) / 100 })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/45 px-3 py-2">
            <span className="text-xs font-bold text-zinc-300 whitespace-nowrap">
              Posición X: {current.x}px
            </span>
            <input
              type="range"
              min={-140}
              max={140}
              step={2}
              value={current.x}
              onChange={(e) => updateActive({ x: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/45 px-3 py-2">
            <span className="text-xs font-bold text-zinc-300 whitespace-nowrap">
              Posición Y: {current.y}px
            </span>
            <input
              type="range"
              min={-140}
              max={80}
              step={2}
              value={current.y}
              onChange={(e) => updateActive({ y: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>

        {/* Acciones finales */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar por defecto
          </button>

          <div className="flex items-center gap-2">
            {savedFeedback && (
              <span className="text-xs font-semibold text-emerald-400">
                ¡Guardado!
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-black hover:bg-cyan-300"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
