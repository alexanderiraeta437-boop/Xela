"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Swords,
  Users,
  ShoppingBag,
  Trophy,
  User as UserIcon,
  LogOut,
  Zap,
  Flame,
  Coins,
  Plus,
  Volume2,
  VolumeX,
  Bell,
  Gift,
  Settings,
  Megaphone,
  Check,
} from "lucide-react";
import { GameEmblem, GameLogo } from "@/components/ui/GameLogo";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { WinterSnowOverlay } from "@/components/event/WinterSnowOverlay";
import { NewYear2027Modal } from "@/components/event/NewYear2027Modal";
import { useAuth } from "@/hooks/useAuth";
import { signOutUser } from "@/lib/auth";
import { getAvatarById } from "@/constants/avatars";
import { getCharacterById } from "@/constants/characters";
import {
  claimAnnouncementGift,
  claimPlayerGift,
  getDailyStreakStatus,
  getGlobalAnnouncements,
  getLocalClaimedGifts,
  getPendingPlayerGifts,
  getRemoteAppUpdateConfig,
  isLocalNewYear2027Claimed,
} from "@/lib/firestore";
import {
  getLobbyReminder,
  triggerDailyLocalReminderIfPermitted,
} from "@/lib/reminders";
import {
  isNewYearPromoActive,
  isWinterEventActive,
} from "@/lib/winterEvent";
import type { GlobalAnnouncement, PlayerGift } from "@/types";
import { soundManager } from "@/game/SoundManager";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPaths?: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Inicio",
    shortLabel: "Inicio",
    icon: Home,
  },
  {
    href: "/arena",
    label: "Arena",
    shortLabel: "Arena",
    icon: Swords,
    matchPaths: ["/arena", "/create-room", "/join-room"],
  },
  {
    href: "/fighters",
    label: "Luchadores",
    shortLabel: "Lucha",
    icon: Users,
  },
  {
    href: "/shop",
    label: "Tienda",
    shortLabel: "Tienda",
    icon: ShoppingBag,
  },
  {
    href: "/ranking",
    label: "Ranking",
    shortLabel: "Rank",
    icon: Trophy,
  },
  {
    href: "/profile",
    label: "Perfil",
    shortLabel: "Perfil",
    icon: UserIcon,
  },
];

export function GameShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, setProfile, selectedFighterId } = useAuth();
  const [audioMuted, setAudioMuted] = useState(
    () => soundManager.getState().muted
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<GlobalAnnouncement[]>([]);
  const [playerGifts, setPlayerGifts] = useState<PlayerGift[]>([]);
  const [claimingPlayerGiftId, setClaimingPlayerGiftId] = useState<string | null>(null);
  const [claimingGiftId, setClaimingGiftId] = useState<string | null>(null);
  const [localClaimedGifts, setLocalClaimedGifts] = useState<string[]>(() =>
    getLocalClaimedGifts()
  );
  const [winterActive, setWinterActive] = useState(() => isWinterEventActive());
  const [newYearModalOpen, setNewYearModalOpen] = useState(() =>
    isNewYearPromoActive() && !isLocalNewYear2027Claimed()
  );

  useEffect(() => {
    return soundManager.subscribe((state) => {
      setAudioMuted(state.muted);
    });
  }, []);

  useEffect(() => {
    let active = true;
    getRemoteAppUpdateConfig()
      .then(() => {
        if (!active) return;
        setWinterActive(isWinterEventActive());
        soundManager.refreshWinterMusic();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (profile?.newYear2027Claimed) {
      setNewYearModalOpen(false);
    }
  }, [profile?.newYear2027Claimed]);

  useEffect(() => {
    let active = true;
    getGlobalAnnouncements()
      .then((list) => {
        if (active) setAnnouncements(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const uid = user?.uid ?? profile?.uid;
    if (!uid) return;
    let active = true;
    getPendingPlayerGifts(uid)
      .then((gifts) => {
        if (active) setPlayerGifts(gifts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.uid, profile?.uid]);

  useEffect(() => {
    if (profile) {
      triggerDailyLocalReminderIfPermitted(profile);
    }
  }, [profile]);

  // La pantalla de combate Phaser ocupa toda la pantalla sin barra lateral
  if (pathname === "/fight") {
    return (
      <div className="min-h-dvh w-screen overflow-y-auto bg-[#050507] p-2 sm:p-4 text-white">
        <div className="mx-auto max-w-6xl">{children}</div>
      </div>
    );
  }

  const isDashboard = pathname === "/dashboard";
  const avatar = getAvatarById(profile?.avatarId);
  const selectedChar = getCharacterById(selectedFighterId);
  const displayName = profile?.displayName || "Luchador";
  const rankingPoints = profile?.rankingPoints ?? 1000;
  const wins = profile?.wins ?? 0;
  const winStreak = profile?.winStreak ?? 0;
  const coins = profile?.coins ?? 0;
  const streakStatus = getDailyStreakStatus(profile, Date.now());
  const lobbyReminder = getLobbyReminder(profile);
  const claimedGiftIds = Array.from(
    new Set([...localClaimedGifts, ...(profile?.claimedGifts ?? [])])
  );
  const hasUnreadOrUnclaimed =
    streakStatus.canClaim ||
    lobbyReminder.isStreakAtRisk ||
    playerGifts.length > 0 ||
    announcements.some(
      (a) => a.rewardCoins > 0 && !claimedGiftIds.includes(a.id)
    ) ||
    announcements.length > 0;

  const handleClaimPlayerGift = async (gift: PlayerGift) => {
    const uid = user?.uid ?? profile?.uid;
    if (!uid || claimingPlayerGiftId) return;
    setClaimingPlayerGiftId(gift.id);
    try {
      const updated = await claimPlayerGift(uid, gift);
      setProfile(updated);
      setPlayerGifts((prev) => prev.filter((g) => g.id !== gift.id));
    } catch (err) {
      console.error("Error reclamando regalo personalizado:", err);
    } finally {
      setClaimingPlayerGiftId(null);
    }
  };

  const handleClaimGift = async (announcement: GlobalAnnouncement) => {
    const uid = user?.uid ?? profile?.uid;
    if (!uid || claimingGiftId) return;
    setClaimingGiftId(announcement.id);
    try {
      const updated = await claimAnnouncementGift(uid, announcement);
      setProfile(updated);
      setLocalClaimedGifts((prev) =>
        Array.from(new Set([...prev, announcement.id]))
      );
    } catch (err) {
      console.error("Error reclamando regalo:", err);
    } finally {
      setClaimingGiftId(null);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    router.replace("/login");
  };

  return (
    <>
    {winterActive && <WinterSnowOverlay />}
    <div className="h-dvh w-screen overflow-hidden flex flex-row bg-[#050507] text-white select-none">
      {/* Fondo ambiental sutil */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-purple-500/10 blur-3xl" />
      </div>

      {/* Sidebar Izquierda fija */}
      <aside className="relative z-20 w-16 sm:w-20 lg:w-48 shrink-0 h-full flex flex-col justify-between border-r border-cyan-500/20 bg-[#0A0F1D]/95 py-1.5 px-1 lg:py-3 lg:px-3 backdrop-blur-xl">
        {/* Arriba: Logo SVG compacto */}
        <div className="flex flex-col gap-1 lg:gap-3 min-h-0">
          <Link
            href="/dashboard"
            className="flex items-center justify-center py-0.5 lg:justify-start lg:px-1.5 lg:py-1 shrink-0"
            title="Duelo Extremo"
          >
            <GameEmblem className="h-7 w-7 sm:h-8 sm:w-8 lg:hidden" />
            <div className="hidden lg:block">
              <GameLogo size="sm" showTagline={false} />
            </div>
          </Link>

          {/* Centro: Navegación */}
          <nav className="flex flex-col gap-0.5 lg:gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.matchPaths?.includes(pathname) ?? false);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-0.5 lg:gap-2.5 rounded-xl border px-1 py-1 lg:px-3 lg:py-2.5 transition-all",
                    active
                      ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                      : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-[10px] leading-none font-semibold lg:hidden">
                    {item.shortLabel}
                  </span>
                  <span className="hidden lg:inline text-sm font-semibold truncate">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Abajo: Botón Salir / Cerrar sesión */}
        <button
          type="button"
          onClick={handleSignOut}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-0.5 lg:gap-2.5 rounded-xl border border-red-500/20 bg-red-500/10 px-1 py-1 lg:px-3 lg:py-2.5 text-red-300 transition-colors hover:bg-red-500/20 shrink-0"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="text-[10px] leading-none font-semibold lg:hidden">
            Salir
          </span>
          <span className="hidden lg:inline text-sm font-semibold">
            Cerrar sesión
          </span>
        </button>
      </aside>

      {/* Columna Derecha */}
      <div className="relative z-10 flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* TopBar compacta */}
        <header className="h-11 lg:h-14 shrink-0 px-3 lg:px-6 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0A0F1D]/80 backdrop-blur-xl">
          {/* Izquierda: Avatar + Nombre completo + Luchador activo */}
          <Link
            href="/profile"
            className="flex items-center gap-2 lg:gap-2.5 min-w-0 shrink-0 group"
          >
            <div
              className="relative flex h-7 w-7 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg lg:rounded-xl border bg-black/70 overflow-hidden"
              style={{
                borderColor: `${selectedChar.themeColor}88`,
                boxShadow: `0 0 10px ${selectedChar.themeColor}33`,
              }}
            >
              <img
                src={avatar.src}
                alt={avatar.name}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col leading-tight">
              <span className="font-display text-xs lg:text-sm font-bold text-white whitespace-nowrap group-hover:text-cyan-300 transition-colors">
                {displayName}
              </span>
              <span className="text-[10px] lg:text-[11px] text-zinc-400 whitespace-nowrap">
                Luchador:{" "}
                <span
                  className="font-semibold"
                  style={{ color: selectedChar.themeColor }}
                >
                  {selectedChar.name}
                </span>
              </span>
            </div>
          </Link>

          {/* Centro: PUNTOS, VICTORIAS, RACHA en píldoras compactas */}
          <div className="hidden md:flex items-center gap-1.5 lg:gap-2.5">
            <div className="flex items-center gap-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1">
              <Zap className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-cyan-400" />
              <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider text-zinc-400">
                Puntos
              </span>
              <span className="font-mono text-xs lg:text-sm font-extrabold text-cyan-300">
                {rankingPoints}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1">
              <Trophy className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-emerald-400" />
              <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider text-zinc-400">
                Victorias
              </span>
              <span className="font-mono text-xs lg:text-sm font-extrabold text-emerald-300">
                {wins}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1">
              <Flame className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-amber-400" />
              <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider text-zinc-400">
                Racha
              </span>
              <span className="font-mono text-xs lg:text-sm font-extrabold text-amber-300">
                {winStreak}
              </span>
            </div>
          </div>

          {/* Derecha: Monedas Xela + botón +, silencio audio y notificaciones */}
          <div className="relative flex shrink-0 items-center gap-1.5 lg:gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 py-0.5 pl-2 pr-0.5 lg:py-1 lg:pl-2.5 lg:pr-1">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono text-xs lg:text-sm font-bold text-amber-300">
                {coins.toLocaleString("es-MX")}
              </span>
              <Link
                href="/shop"
                className="ml-0.5 flex h-5 w-5 lg:h-6 lg:w-6 items-center justify-center rounded-lg bg-amber-400 text-black transition-colors hover:bg-amber-300"
                title="Ir a la tienda"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.toggleMute();
              }}
              className={cn(
                "flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 transition-colors",
                audioMuted ? "text-rose-400" : "text-zinc-300 hover:text-white"
              )}
              title={audioMuted ? "Activar audio" : "Silenciar audio"}
              aria-label={audioMuted ? "Activar audio" : "Silenciar audio"}
            >
              {audioMuted ? (
                <VolumeX className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 text-zinc-300 transition-all hover:border-cyan-400/35 hover:text-white active:scale-95"
              title="Notificaciones"
              aria-label="Notificaciones"
              aria-expanded={notifOpen}
            >
              <Bell className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
              {hasUnreadOrUnclaimed && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 text-zinc-300 transition-all hover:border-cyan-400/35 hover:text-white active:scale-95"
              title="Configuración"
              aria-label="Configuración"
            >
              <Settings className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
            </button>
          </div>
        </header>

        {/* Área de Contenido */}
        <main
          className={cn(
            "flex-1 min-h-0",
            isDashboard
              ? "overflow-hidden"
              : "overflow-y-auto overscroll-contain touch-pan-y p-3 lg:p-6"
          )}
        >
          {children}
        </main>
      </div>
    </div>

    {notifOpen && (
      <>
        <div
          className="fixed inset-0 z-[998]"
          onClick={() => setNotifOpen(false)}
          aria-hidden="true"
        />
        <div
          role="dialog"
          aria-label="Notificaciones"
          className="fixed top-12 right-3 z-[999] max-h-[75dvh] w-80 max-w-[88vw] overflow-y-auto rounded-2xl border border-cyan-500/25 bg-[#0D1322]/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl animate-xela-dropdown space-y-2.5"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Notificaciones y Anuncios
          </p>

          <div
            className={cn(
              "flex items-start gap-2 rounded-xl border p-2.5 text-xs",
              lobbyReminder.isStreakAtRisk
                ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                : "border-cyan-400/25 bg-cyan-500/10 text-cyan-100"
            )}
          >
            <Flame
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                lobbyReminder.isStreakAtRisk ? "text-rose-400" : "text-cyan-400"
              )}
            />
            <div>
              <p className="font-bold text-white">{lobbyReminder.headline}</p>
              <p className="mt-0.5 text-[11px] leading-snug opacity-90">
                {lobbyReminder.message}
              </p>
            </div>
          </div>

          {streakStatus.canClaim && (
            <Link
              href="/dashboard"
              onClick={() => setNotifOpen(false)}
              className="flex items-center gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-200 transition-colors hover:bg-amber-400/20"
            >
              <Gift className="h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-bold text-white">Recompensa Diaria</p>
                <p className="text-[11px] text-amber-200/80">
                  ¡Tienes +{streakStatus.projectedRewardCoins} Coins listas!
                </p>
              </div>
            </Link>
          )}

          {announcements.map((ann) => {
            const isClaimed = claimedGiftIds.includes(ann.id);
            const isClaiming = claimingGiftId === ann.id;
            return (
              <div
                key={ann.id}
                className="rounded-xl border border-cyan-400/25 bg-black/50 p-2.5 text-xs space-y-2"
              >
                <div className="flex items-start gap-2">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white">{ann.title}</p>
                    {ann.body && (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">
                        {ann.body}
                      </p>
                    )}
                  </div>
                </div>

                {ann.rewardCoins > 0 && (
                  <button
                    type="button"
                    disabled={isClaimed || isClaiming || !(user?.uid ?? profile?.uid)}
                    onClick={() => handleClaimGift(ann)}
                    className={cn(
                      "flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[11px] font-black uppercase tracking-wider transition-all",
                      isClaimed
                        ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                        : "bg-gradient-to-r from-amber-400 to-yellow-300 text-black hover:brightness-105"
                    )}
                  >
                    {isClaimed ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        RECLAMADO (+{ann.rewardCoins} 🪙)
                      </>
                    ) : isClaiming ? (
                      "RECLAMANDO..."
                    ) : (
                      <>
                        <Gift className="h-3.5 w-3.5" />
                        RECLAMAR MONEDAS (+{ann.rewardCoins} 🪙)
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {!streakStatus.canClaim && announcements.length === 0 && (
            <p className="text-xs text-zinc-400 py-1">
              No tienes notificaciones pendientes. ¡Sigue combatiendo!
            </p>
          )}
        </div>
      </>
    )}

    <SettingsModal
      open={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      displayName={displayName}
      uid={user?.uid ?? profile?.uid}
      onSignOut={handleSignOut}
    />

    <NewYear2027Modal
      open={newYearModalOpen}
      uid={user?.uid ?? profile?.uid}
      onClose={() => setNewYearModalOpen(false)}
      onProfileUpdated={(updated) => setProfile(updated)}
    />

    {/* Modal de Regalo y Mensaje Personalizado para este jugador */}
    {playerGifts.length > 0 && (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
        <div className="animate-xela-modal w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0A0F1D] p-5 text-center shadow-[0_0_40px_rgba(251,191,36,0.25)]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15">
            <Gift className="h-6 w-6 text-amber-300" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
            Regalo Especial para Ti
          </p>
          <h3 className="mt-1 font-display text-xl font-black text-white">
            {playerGifts[0].title}
          </h3>
          {playerGifts[0].message && (
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              {playerGifts[0].message}
            </p>
          )}

          <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-black/50 p-3">
            {playerGifts[0].rewardCoins > 0 && (
              <p className="font-mono text-base font-black text-amber-300">
                +{playerGifts[0].rewardCoins.toLocaleString("es-MX")} Monedas 🪙
              </p>
            )}
            {playerGifts[0].rewardIcons.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {playerGifts[0].rewardIcons.map((iconId) => {
                  const av = getAvatarById(iconId);
                  return (
                    <div
                      key={iconId}
                      className="flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2 py-1 text-[11px] font-bold text-cyan-200"
                    >
                      <img
                        src={av.src}
                        alt={av.name}
                        className="h-5 w-5 rounded object-cover"
                      />
                      <span>{av.name}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={claimingPlayerGiftId === playerGifts[0].id}
            onClick={() => handleClaimPlayerGift(playerGifts[0])}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 py-3 font-display text-sm font-black uppercase tracking-wider text-black shadow-[0_0_20px_rgba(251,191,36,0.45)] hover:brightness-105 disabled:opacity-60"
          >
            <Gift className="h-4 w-4" />
            {claimingPlayerGiftId === playerGifts[0].id
              ? "RECLAMANDO..."
              : "RECLAMAR"}
          </button>
        </div>
      </div>
    )}
    </>
  );
}
