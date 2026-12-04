"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Settings,
  Music,
  Volume2,
  Gamepad2,
  UserCheck,
  LogOut,
  Copy,
  Check,
} from "lucide-react";
import { soundManager } from "@/game/SoundManager";
import { ControlsEditorModal } from "@/components/settings/ControlsEditorModal";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  uid: string | undefined;
  onSignOut: () => void;
}

export function SettingsModal({
  open,
  onClose,
  displayName,
  uid,
  onSignOut,
}: SettingsModalProps) {
  const [musicVol, setMusicVol] = useState(
    () => Math.round(soundManager.getState().musicVolume * 100)
  );
  const [sfxVol, setSfxVol] = useState(
    () => Math.round(soundManager.getState().sfxVolume * 100)
  );
  const [controlsOpen, setControlsOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    return soundManager.subscribe((s) => {
      setMusicVol(Math.round(s.musicVolume * 100));
      setSfxVol(Math.round(s.sfxVolume * 100));
    });
  }, []);

  if (!open) return null;

  const handleCopyUid = () => {
    if (!uid) return;
    navigator.clipboard?.writeText(uid).catch(() => {});
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="animate-xela-modal flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#0A0E17] p-4 sm:p-5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-base font-black uppercase tracking-wide text-white">
                Configuración
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar configuración"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {/* Volumen de música */}
            <div className="rounded-xl border border-white/10 bg-black/45 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-zinc-200">
                  <Music className="h-3.5 w-3.5 text-cyan-400" />
                  Volumen de Música
                </span>
                <span className="font-mono text-cyan-300">{musicVol}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={musicVol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setMusicVol(v);
                  soundManager.setMusicVolume(v / 100);
                }}
                className="w-full accent-cyan-400"
              />
            </div>

            {/* Volumen de efectos */}
            <div className="rounded-xl border border-white/10 bg-black/45 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-zinc-200">
                  <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                  Volumen de Efectos
                </span>
                <span className="font-mono text-amber-300">{sfxVol}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sfxVol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setSfxVol(v);
                  soundManager.setSfxVolume(v / 100);
                }}
                className="w-full accent-amber-400"
              />
            </div>

            {/* Estado de cuenta / UID */}
            <div className="rounded-xl border border-white/10 bg-black/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Cuenta: {displayName}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">
                    UID: {uid ?? "Sin sesión"}
                  </p>
                </div>
                {uid && (
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1 text-[10px] font-bold text-zinc-300 hover:text-white"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copiar UID
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Botón Configurar Controles */}
            <button
              type="button"
              onClick={() => setControlsOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/15 px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider text-cyan-200 transition-colors hover:bg-cyan-400/25"
            >
              <Gamepad2 className="h-4 w-4" />
              Configurar Controles
            </button>

            {/* Cerrar sesión */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider text-rose-200 transition-colors hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" />
              Cerrar Sesión
            </button>
          </div>
        </div>
      </div>

      <ControlsEditorModal
        open={controlsOpen}
        onClose={() => setControlsOpen(false)}
      />
    </>
  );
}
