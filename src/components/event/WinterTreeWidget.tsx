"use client";

import React, { useState } from "react";
import { X, Gift, Sparkles, Check } from "lucide-react";
import type { UserProfile } from "@/types";
import { getWinterDateKey } from "@/lib/winterEvent";
import { claimWinterTreeGift, getLocalWinterTreeClaimed } from "@/lib/firestore";
import { cn } from "@/lib/utils";

interface WinterTreeWidgetProps {
  uid: string | undefined;
  profile: UserProfile | null;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function WinterTreeWidget({
  uid,
  profile,
  onProfileUpdated,
}: WinterTreeWidgetProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayKey = getWinterDateKey();
  const claimedDates = Array.from(
    new Set([
      ...getLocalWinterTreeClaimed(),
      ...(profile?.winterTreeClaimed ?? []),
    ])
  );
  const alreadyClaimedToday = claimedDates.includes(todayKey);

  const handleClaim = async () => {
    if (!uid || alreadyClaimedToday || claiming) return;
    setClaiming(true);
    setErrorMsg(null);
    try {
      const res = await claimWinterTreeGift(uid);
      onProfileUpdated(res.updatedProfile);
      setClaimedReward(res.rewardCoins);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo abrir el regalo."
      );
    } finally {
      setClaiming(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        title="Regalos Bajo el Árbol"
        className="group relative flex h-full min-w-[118px] sm:min-w-[132px] shrink-0 snap-start flex-col items-center justify-between rounded-xl border border-emerald-400/45 bg-gradient-to-b from-[#08241d] via-[#071821] to-[#0b1020] p-2 transition-all hover:border-amber-300/70 shadow-[0_0_18px_rgba(16,185,129,0.2)]"
      >
        <div className="flex w-full items-center justify-between text-[9px] font-black">
          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-emerald-300">
            ÁRBOL
          </span>
          {!alreadyClaimedToday && (
            <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#FACC15] animate-ping" />
          )}
        </div>

        {/* Árbol de Navidad SVG profesional con luces parpadeantes y regalos */}
        <svg
          viewBox="0 0 120 120"
          className="h-14 w-14 sm:h-16 sm:w-16 drop-shadow-[0_0_10px_rgba(16,185,129,0.4)]"
        >
          {/* Estrella dorada */}
          <polygon
            points="60,6 64,16 75,16 66,22 69,32 60,26 51,32 54,22 45,16 56,16"
            fill="#FACC15"
          />
          {/* Capas del pino */}
          <polygon points="60,22 34,54 86,54" fill="#059669" />
          <polygon points="60,40 26,76 94,76" fill="#047857" />
          <polygon points="60,58 18,96 102,96" fill="#065F46" />
          {/* Tronco */}
          <rect x="52" y="96" width="16" height="12" rx="2" fill="#78350F" />
          {/* Luces parpadeantes */}
          <circle cx="54" cy="42" r="2.8" fill="#FACC15" className="animate-pulse" />
          <circle cx="68" cy="48" r="2.8" fill="#FF1E42" className="animate-pulse" />
          <circle cx="44" cy="66" r="2.8" fill="#38BDF8" className="animate-pulse" />
          <circle cx="62" cy="64" r="2.8" fill="#FACC15" className="animate-pulse" />
          <circle cx="76" cy="70" r="2.8" fill="#FF1E42" className="animate-pulse" />
          <circle cx="38" cy="86" r="3" fill="#FF1E42" className="animate-pulse" />
          <circle cx="60" cy="84" r="3" fill="#38BDF8" className="animate-pulse" />
          <circle cx="82" cy="88" r="3" fill="#FACC15" className="animate-pulse" />
          {/* Cajas de regalo en la base */}
          <rect x="20" y="96" width="18" height="14" rx="2" fill="#DC2626" />
          <rect x="27" y="96" width="4" height="14" fill="#FACC15" />
          <rect x="82" y="94" width="20" height="16" rx="2" fill="#2563EB" />
          <rect x="90" y="94" width="4" height="16" fill="#F8FAFC" />
        </svg>

        <span className="w-full truncate text-center font-display text-[10px] font-black uppercase text-amber-300">
          {alreadyClaimedToday ? "Regalo Abierto" : "¡Abrir Regalo!"}
        </span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="animate-xela-modal relative w-full max-w-md rounded-2xl border border-emerald-400/40 bg-gradient-to-b from-[#0A1815] to-[#0A0E17] p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Cerrar Regalos Bajo el Árbol"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
              <Gift className="h-7 w-7" />
            </div>

            <h3 className="font-display text-lg font-black uppercase tracking-wide text-white">
              Regalos Bajo el Árbol
            </h3>
            <p className="mt-1 text-xs text-emerald-200/80">
              Abre tu caja festiva diaria del Evento Navideño Xela.
            </p>

            {claimedReward !== null ? (
              <div className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-4">
                <Sparkles className="mx-auto h-6 w-6 text-amber-300" />
                <p className="mt-1 font-display text-xl font-black text-amber-300">
                  +{claimedReward} Xela Coins
                </p>
                <p className="text-xs text-emerald-200">
                  ¡Regalo reclamado y guardado en tu cuenta!
                </p>
              </div>
            ) : alreadyClaimedToday ? (
              <div className="mt-4 rounded-xl border border-white/10 bg-black/45 p-4 text-xs text-zinc-300">
                <Check className="mx-auto mb-1 h-5 w-5 text-emerald-400" />
                Ya reclamaste el regalo de hoy ({todayKey}). ¡Vuelve mañana!
              </div>
            ) : (
              <button
                type="button"
                disabled={claiming || !uid}
                onClick={handleClaim}
                className={cn(
                  "mt-5 w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 py-3 font-display text-sm font-black uppercase tracking-wider text-black shadow-[0_0_22px_rgba(251,191,36,0.45)] transition-transform hover:scale-[1.02]",
                  claiming && "opacity-60"
                )}
              >
                {claiming ? "Abriendo Caja..." : "ABRIR REGALO DE HOY"}
              </button>
            )}

            {errorMsg && (
              <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
