"use client";

import React, { useState } from "react";
import { PartyPopper, Gift, X, Sparkles } from "lucide-react";
import type { UserProfile } from "@/types";
import { claimNewYear2027Gift } from "@/lib/firestore";

interface NewYear2027ModalProps {
  open: boolean;
  uid: string | undefined;
  onClose: () => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function NewYear2027Modal({
  open,
  uid,
  onClose,
  onProfileUpdated,
}: NewYear2027ModalProps) {
  const [claiming, setClaiming] = useState(false);
  const [result, setResult] = useState<{
    coinsAwarded: number;
    unlockedAvatarName: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleClaim = async () => {
    if (!uid || claiming) return;
    setClaiming(true);
    setErrorMsg(null);
    try {
      const res = await claimNewYear2027Gift(uid);
      onProfileUpdated(res.updatedProfile);
      setResult({
        coinsAwarded: res.coinsAwarded,
        unlockedAvatarName: res.unlockedAvatarName,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo canjear el regalo."
      );
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1002] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-xela-modal relative w-full max-w-md rounded-2xl border border-amber-400/50 bg-gradient-to-b from-[#1A1306] via-[#0E111E] to-[#080A12] p-5 text-center shadow-[0_0_40px_rgba(251,191,36,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar regalo de Año Nuevo"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-400/20 text-amber-300">
          <PartyPopper className="h-7 w-7" />
        </div>

        <h2 className="font-display text-xl font-black uppercase tracking-wide text-amber-300">
          ¡FELIZ AÑO NUEVO 2027!
        </h2>
        <p className="mt-1 text-xs text-zinc-300">
          Gracias por combatir en Duelo Extremo. Tienes un regalo exclusivo disponible del 1 al 5 de enero.
        </p>

        {result ? (
          <div className="mt-4 space-y-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-4">
            <Sparkles className="mx-auto h-6 w-6 text-amber-300" />
            <p className="font-display text-lg font-black text-amber-300">
              +{result.coinsAwarded.toLocaleString("es-MX")} Coins
            </p>
            <p className="text-xs font-bold text-white">
              + Icono Desbloqueado: {result.unlockedAvatarName}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 w-full rounded-xl bg-emerald-400 py-2 font-display text-xs font-black uppercase text-black"
            >
              ¡Genial!
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={claiming || !uid}
            onClick={handleClaim}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 py-3 font-display text-sm font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(251,191,36,0.5)] transition-transform hover:scale-[1.02]"
          >
            <Gift className="h-4 w-4" />
            {claiming ? "Canjeando..." : "CANJEAR REGALO GRATIS"}
          </button>
        )}

        {errorMsg && (
          <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>
        )}
      </div>
    </div>
  );
}
