"use client";

import React, { useState } from "react";
import {
  X,
  Zap,
  Gauge,
  Heart,
  Lock,
  Check,
  Coins,
  ArrowUpCircle,
  Sparkles,
  Snowflake,
} from "lucide-react";
import type { Fighter, FighterUpgradeStat, UserProfile } from "@/types";
import {
  getFighterUpgradeLevels,
  getNextUpgradeCost,
  UPGRADE_MAX_LEVEL,
  UPGRADE_STAT_META,
} from "@/lib/upgrades";
import {
  getEquippedSkinForFighter,
  getSkinsForFighter,
  isSkinUnlocked,
} from "@/lib/skins";
import {
  equipFighterSkin,
  unlockSkinWithCoins,
  upgradeFighterStat,
} from "@/lib/firestore";
import { FighterPreview } from "@/components/fighters/FighterPreview";
import { cn } from "@/lib/utils";

interface FighterUpgradeModalProps {
  fighter: Fighter | null;
  unlocked: boolean;
  isSelected: boolean;
  uid: string | undefined;
  profile: UserProfile | null;
  onClose: () => void;
  onSelectFighter: (fighterId: string) => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

const STAT_ICONS: Record<FighterUpgradeStat, React.ElementType> = {
  power: Zap,
  speed: Gauge,
  hp: Heart,
};

export function FighterUpgradeModal({
  fighter,
  unlocked,
  isSelected,
  uid,
  profile,
  onClose,
  onSelectFighter,
  onProfileUpdated,
}: FighterUpgradeModalProps) {
  const [activeTab, setActiveTab] = useState<"stats" | "skins">("stats");
  const [upgradingStat, setUpgradingStat] = useState<FighterUpgradeStat | null>(null);
  const [skinActionId, setSkinActionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!fighter) return null;

  const levels = getFighterUpgradeLevels(fighter.id, profile);
  const coins = profile?.coins ?? 0;
  const skins = getSkinsForFighter(fighter.id);
  const equippedSkin = getEquippedSkinForFighter(fighter.id, profile);

  const handleUpgrade = async (stat: FighterUpgradeStat) => {
    if (!uid || upgradingStat) return;
    setErrorMsg(null);
    setUpgradingStat(stat);
    try {
      const updated = await upgradeFighterStat(uid, fighter.id, stat);
      onProfileUpdated(updated);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo mejorar la estadística."
      );
    } finally {
      setUpgradingStat(null);
    }
  };

  const handleEquipSkin = async (skinId: string) => {
    if (!uid || skinActionId) return;
    setErrorMsg(null);
    setSkinActionId(skinId);
    try {
      const updated = await equipFighterSkin(uid, fighter.id, skinId);
      onProfileUpdated(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo equipar la skin.");
    } finally {
      setSkinActionId(null);
    }
  };

  const handleBuySkin = async (skinId: string) => {
    if (!uid || skinActionId) return;
    setErrorMsg(null);
    setSkinActionId(skinId);
    try {
      const updated = await unlockSkinWithCoins(uid, skinId);
      onProfileUpdated(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo comprar la skin.");
    } finally {
      setSkinActionId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-xela-modal relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0A0E17] p-4 shadow-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ficha de luchador"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-white/35 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Cabecera del personaje con previsualización de skin equipada */}
        <div className="flex shrink-0 items-center gap-4 pr-8">
          <div
            className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border bg-black/60 p-2"
            style={{
              borderColor: `${equippedSkin.accentColor}99`,
              boxShadow: `0 0 24px ${equippedSkin.auraColor}44`,
              backgroundColor:
                equippedSkin.rarity === "base" ? undefined : `${equippedSkin.primaryColor}66`,
            }}
          >
            <FighterPreview
              fighterId={fighter.id}
              skin={equippedSkin}
              alt={fighter.name}
              animateIdle
              className="h-full w-full"
            />
            {equippedSkin.isWinterExclusive && (
              <Snowflake className="absolute -right-1 -top-1 z-30 h-4 w-4 text-cyan-300" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-black uppercase tracking-wide text-white sm:text-xl">
                {fighter.name}
              </h3>
              {!unlocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-600 bg-zinc-900 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                  <Lock className="h-3 w-3" />
                  Bloqueado
                </span>
              )}
            </div>
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: equippedSkin.accentColor }}
            >
              {equippedSkin.name}
            </p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-xs font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              {coins} Monedas disponibles
            </div>
          </div>
        </div>

        {/* Pestañas: Estadísticas | Aspectos / Skins */}
        <div className="mt-3 grid shrink-0 grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("stats")}
            className={cn(
              "rounded-lg py-1.5 font-display text-xs font-black uppercase tracking-wider transition-all",
              activeTab === "stats"
                ? "bg-cyan-400 text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            Estadísticas
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("skins")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-display text-xs font-black uppercase tracking-wider transition-all",
              activeTab === "skins"
                ? "bg-amber-400 text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            ASPECTOS / SKINS
          </button>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
        {activeTab === "stats" ? (
          <div className="space-y-2.5 pb-1">
            {UPGRADE_STAT_META.map((meta) => {
              const Icon = STAT_ICONS[meta.key];
              const level = levels[meta.key];
              const cost = getNextUpgradeCost(level);
              const isMax = cost === null;
              const canAfford = cost !== null && coins >= cost;
              const isBusy = upgradingStat === meta.key;

              return (
                <div
                  key={meta.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/45 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{ color: meta.color }}
                      />
                      <span className="font-display text-sm font-bold text-white">
                        {meta.label}
                      </span>
                      <span className="rounded-md border border-white/10 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
                        Nv. {level}/{UPGRADE_MAX_LEVEL}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {Array.from({ length: UPGRADE_MAX_LEVEL }).map((_, idx) => (
                        <span
                          key={idx}
                          className={cn(
                            "h-1.5 flex-1 rounded-full transition-all",
                            idx < level ? "opacity-100" : "bg-zinc-800 opacity-60"
                          )}
                          style={
                            idx < level
                              ? {
                                  backgroundColor: meta.color,
                                  boxShadow: `0 0 8px ${meta.color}66`,
                                }
                              : undefined
                          }
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[10px] text-zinc-400">
                      {meta.bonusPerLevel}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isMax || !canAfford || isBusy || !uid}
                    onClick={() => handleUpgrade(meta.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-display text-xs font-black uppercase tracking-wider transition-all",
                      isMax
                        ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                        : canAfford
                          ? "bg-amber-400 text-black shadow-[0_0_14px_rgba(251,191,36,0.35)] hover:bg-amber-300"
                          : "cursor-not-allowed border border-white/10 bg-zinc-900 text-zinc-500"
                    )}
                  >
                    {isMax ? (
                      "MÁX"
                    ) : isBusy ? (
                      "..."
                    ) : (
                      <>
                        <ArrowUpCircle className="h-3.5 w-3.5" />
                        {cost} 🪙
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 pb-2 sm:grid-cols-3">
            {skins.map((skin) => {
              const skinUnlocked = isSkinUnlocked(skin.id, profile);
              const isEquipped = equippedSkin.id === skin.id;
              const isBusy = skinActionId === skin.id;
              const canBuy = Boolean(skin.priceCoins && coins >= skin.priceCoins);

              return (
                <div
                  key={skin.id}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-3 transition-all",
                    isEquipped
                      ? "border-cyan-400 bg-cyan-400/10"
                      : "border-white/10 bg-black/50"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase"
                        style={{
                          backgroundColor: `${skin.accentColor}25`,
                          color: skin.accentColor,
                        }}
                      >
                        {skin.rarity === "festive"
                          ? "NAVIDAD"
                          : skin.rarity === "pro"
                            ? "PRO"
                            : "BASE"}
                      </span>
                      {!skinUnlocked && <Lock className="h-3 w-3 text-zinc-400" />}
                    </div>

                    <div
                      className="my-2 flex h-20 items-center justify-center rounded-xl border p-2"
                      style={{
                        borderColor: `${skin.accentColor}55`,
                        backgroundColor: `${skin.primaryColor}88`,
                        boxShadow: `inset 0 0 16px ${skin.auraColor}33`,
                      }}
                    >
                      <FighterPreview
                        fighterId={fighter.id}
                        skin={skin}
                        alt={skin.name}
                        animateIdle
                        className="h-16 w-16"
                      />
                    </div>

                    <p className="text-xs font-bold text-white leading-tight">
                      {skin.name}
                    </p>
                  </div>

                  <div className="mt-2.5">
                    {skinUnlocked ? (
                      <button
                        type="button"
                        disabled={isEquipped || isBusy || !uid}
                        onClick={() => handleEquipSkin(skin.id)}
                        className={cn(
                          "w-full rounded-lg py-1.5 font-display text-[11px] font-black uppercase tracking-wider transition-all",
                          isEquipped
                            ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                            : "bg-cyan-400 text-black hover:bg-cyan-300"
                        )}
                      >
                        {isEquipped ? "EQUIPADA ✓" : isBusy ? "..." : "EQUIPAR"}
                      </button>
                    ) : skin.priceCoins ? (
                      <button
                        type="button"
                        disabled={!canBuy || isBusy || !uid}
                        onClick={() => handleBuySkin(skin.id)}
                        className={cn(
                          "w-full rounded-lg py-1.5 font-display text-[11px] font-black uppercase tracking-wider transition-all",
                          canBuy
                            ? "bg-amber-400 text-black hover:bg-amber-300"
                            : "cursor-not-allowed border border-white/10 bg-zinc-900 text-zinc-500"
                        )}
                      >
                        {isBusy ? "..." : `${skin.priceCoins} 🪙`}
                      </button>
                    ) : (
                      <span className="block rounded-lg border border-cyan-400/25 bg-cyan-400/10 py-1.5 text-center text-[10px] font-bold text-cyan-200">
                        Solo Cajas Evento
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>

        {errorMsg && (
          <p className="mt-2 shrink-0 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}

        {/* Pie: seleccionar luchador */}
        <div className="mt-2 flex shrink-0 items-center justify-end gap-2 border-t border-white/10 bg-[#0A0E17] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
          >
            Cerrar
          </button>
          {unlocked && (
            <button
              type="button"
              onClick={() => {
                onSelectFighter(fighter.id);
                onClose();
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-black uppercase tracking-wider transition-all",
                isSelected
                  ? "border border-cyan-400/40 bg-cyan-400/20 text-cyan-200"
                  : "bg-cyan-400 text-black hover:bg-cyan-300"
              )}
            >
              <Check className="h-3.5 w-3.5" />
              {isSelected ? "Seleccionado" : "Usar Luchador"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
