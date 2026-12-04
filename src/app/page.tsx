"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import {
  Swords,
  Zap,
  Gauge,
  Cloud,
  Gamepad2,
  Download,
  Smartphone,
  WifiOff,
  Check,
  ShieldCheck,
} from "lucide-react";
import { LoadingScreen } from "@/components/loading/LoadingScreen";
import { GameLogo } from "@/components/ui/GameLogo";
import { Footer } from "@/components/layout/Footer";
import { LegalModal, type LegalTab } from "@/components/legal/LegalModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CHARACTERS } from "@/constants/characters";
import { getCachedSession } from "@/lib/session";
import { acceptLegalTerms, getRemoteAppUpdateConfig } from "@/lib/firestore";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

const DEFAULT_APK_URL =
  "https://github.com/alexanderiraeta437-boop/Xela/releases/download/v2.0.0/DueloExtremo-v2.0.apk";

const IS_OFFLINE_APK = process.env.NEXT_PUBLIC_OFFLINE_APK === "true";

export default function LandingPage() {
  const router = useRouter();
  const [isNativeApk, setIsNativeApk] = useState<boolean | null>(
    IS_OFFLINE_APK ? true : null
  );
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>("terminos");
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [apkVersion, setApkVersion] = useState<string>(APP_VERSION);

  useEffect(() => {
    const native = IS_OFFLINE_APK || Capacitor.isNativePlatform();
    setIsNativeApk(native);

    if (native) {
      return;
    }

    // En navegador web: consultar apkUrl directo desde Firestore (apps_config/duelo_extremo)
    getRemoteAppUpdateConfig()
      .then((cfg) => {
        if (cfg?.apkUrl) {
          setApkUrl(cfg.apkUrl);
        }
        if (cfg?.latestVersion) {
          setApkVersion(cfg.latestVersion);
        }
      })
      .catch(() => {
        // Mantener valores por defecto si no hay configuración remota o red
      });
  }, [router]);

  const openLegalTab = (tab: LegalTab) => {
    setLegalTab(tab);
    setLegalModalOpen(true);
  };

  const handlePlayWeb = async () => {
    if (!termsAccepted) return;
    await acceptLegalTerms();
    const cachedSession = getCachedSession();
    router.push(cachedSession ? "/dashboard" : "/login");
  };

  const handleDownloadApk = async () => {
    if (!termsAccepted) return;
    await acceptLegalTerms();

    let targetUrl = apkUrl;
    try {
      const remoteCfg = await getRemoteAppUpdateConfig();
      if (remoteCfg?.apkUrl) {
        targetUrl = remoteCfg.apkUrl;
        setApkUrl(remoteCfg.apkUrl);
      }
      if (remoteCfg?.latestVersion) {
        setApkVersion(remoteCfg.latestVersion);
      }
    } catch {
      // Usar URL actual si falla la consulta en vivo
    }

    const link = document.createElement("a");
    link.href = targetUrl;
    link.setAttribute("download", `DueloExtremo-v${apkVersion}.apk`);
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // En APK nativa u offline build omitir la landing page promocional y mostrar carga directa
  if (IS_OFFLINE_APK || isNativeApk === true) {
    return (
      <LoadingScreen
        onReady={() => {
          const cachedSession = getCachedSession();
          router.replace(cachedSession ? "/dashboard" : "/login");
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#050507] text-white">
      <LegalModal
        open={legalModalOpen}
        initialTab={legalTab}
        onClose={() => setLegalModalOpen(false)}
        onAccept={() => setTermsAccepted(true)}
      />

      {/* Header Público Web */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050507]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <GameLogo size="sm" showTagline />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Iniciar Sesión
              </Button>
            </Link>
            <Link href="/register">
              <Button
                size="sm"
                className="bg-cyan-400 font-bold text-black hover:bg-cyan-300"
              >
                Crear Cuenta
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-white/10 bg-xela-grid py-14 sm:py-20">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(0,240,255,0.12),transparent_48%),radial-gradient(ellipse_at_bottom_right,rgba(255,30,66,0.12),transparent_48%)]" />

          <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
            <GameLogo size="xl" showTagline className="mb-6 justify-center" />

            <Badge
              variant="accent"
              className="mb-4 border-cyan-400/30 bg-cyan-400/10 px-4 py-1 text-xs uppercase tracking-[0.2em] text-cyan-300"
            >
              Cyber-Arcade 2D • v{apkVersion} • Made by Xela
            </Badge>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Duelo Extremo - Juego de Combates 1v1 Arcade Online y Offline
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-lg">
              Combates rápidos al mejor de 3 rondas con luchadores articulados,
              modo contra IA en 3 dificultades o salas privadas 1v1 con
              sincronización automática en la nube con tu Xela ID.
            </p>

            {/* Casilla de verificación OBLIGATORIA */}
            <div className="mt-8 w-full max-w-xl rounded-2xl border border-white/15 bg-[#0A0E17]/90 p-4 text-left shadow-xl">
              <label className="flex cursor-pointer items-start gap-3">
                <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="peer sr-only"
                    aria-label="Aceptar Términos y Condiciones, Política de Privacidad y uso de Cookies"
                  />
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-md border transition-all",
                      termsAccepted
                        ? "border-cyan-400 bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,240,255,0.5)]"
                        : "border-zinc-500 bg-zinc-950 hover:border-cyan-400/70"
                    )}
                  >
                    {termsAccepted && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                </span>

                <span className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  He leído y acepto los{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      openLegalTab("terminos");
                    }}
                    className="font-semibold text-cyan-400 underline underline-offset-2 hover:text-cyan-300"
                  >
                    Términos y Condiciones
                  </button>
                  , la{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      openLegalTab("privacidad");
                    }}
                    className="font-semibold text-cyan-400 underline underline-offset-2 hover:text-cyan-300"
                  >
                    Política de Privacidad
                  </button>{" "}
                  y el uso de{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      openLegalTab("cookies");
                    }}
                    className="font-semibold text-cyan-400 underline underline-offset-2 hover:text-cyan-300"
                  >
                    Cookies
                  </button>
                  .
                </span>
              </label>

              {!termsAccepted && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300/90">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Marca esta casilla para habilitar el acceso web y la descarga de la APK.
                </p>
              )}
            </div>

            {/* 2 Botones principales */}
            <div className="mt-7 flex w-full max-w-xl flex-col items-stretch justify-center gap-4 sm:flex-row">
              <div className="flex flex-1 flex-col items-center">
                <Button
                  type="button"
                  size="lg"
                  disabled={!termsAccepted}
                  onClick={handlePlayWeb}
                  className={cn(
                    "h-13 w-full text-sm font-black uppercase tracking-wider transition-all",
                    termsAccepted
                      ? "bg-[#00F0FF] text-black shadow-[0_0_28px_rgba(0,240,255,0.35)] hover:bg-cyan-300"
                      : "cursor-not-allowed border border-white/10 bg-zinc-900 text-zinc-500 opacity-50"
                  )}
                >
                  <Swords className="h-4 w-4" />
                  JUGAR EN WEB
                </Button>
                <span className="mt-1.5 text-[11px] text-zinc-500">
                  Navegador PC y Móvil • Acceso instantáneo
                </span>
              </div>

              <div className="flex flex-1 flex-col items-center">
                <Button
                  type="button"
                  size="lg"
                  disabled={!termsAccepted}
                  onClick={handleDownloadApk}
                  className={cn(
                    "h-13 w-full text-sm font-black uppercase tracking-wider transition-all",
                    termsAccepted
                      ? "border border-amber-400/50 bg-gradient-to-r from-[#FF1E42] via-[#E11D48] to-[#F59E0B] text-white shadow-[0_0_28px_rgba(255,30,66,0.35)] hover:brightness-110"
                      : "cursor-not-allowed border border-white/10 bg-zinc-900 text-zinc-500 opacity-50"
                  )}
                >
                  <Download className="h-4 w-4" />
                  DESCARGAR APK (ANDROID)
                </Button>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                  <Smartphone className="h-3 w-3 text-amber-400" />
                  v{apkVersion} • Android 8.0+
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Características clave */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 text-center">
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Diseñado para Combates Cyber-Arcade
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Rendimiento nativo tanto en navegador como en tu teléfono Android.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: WifiOff,
                title: "Modo Offline / Online",
                desc: "Combate contra la IA en 3 dificultades sin internet o crea salas privadas 1v1 con código de 6 caracteres.",
                color: "text-cyan-400",
              },
              {
                icon: Gauge,
                title: "60 FPS Fluidos",
                desc: "Motor Phaser 3 optimizado con luchadores cyber-ninja articulados, estelas de impacto y efectos de cámara.",
                color: "text-rose-400",
              },
              {
                icon: Cloud,
                title: "Progreso Guardado con Xela ID",
                desc: "Tus Xela Coins, artefactos equipados, nivel, rachas y ranking se respaldan en la nube automáticamente.",
                color: "text-amber-400",
              },
              {
                icon: Gamepad2,
                title: "Controles Táctiles y Teclado",
                desc: "Cruceta y botones horizontales en móvil/APK o teclas WASD/Flechas + J, K, L en computadora.",
                color: "text-emerald-400",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-[#0A0E17] p-6 transition-colors hover:border-cyan-400/35"
                >
                  <div
                    className={cn(
                      "mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/70",
                      item.color
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {item.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Plantel Oficial */}
        <section className="border-t border-white/10 bg-[#070910] py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-400">
                  <Zap className="h-3.5 w-3.5" />
                  Plantel Oficial
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl">
                  8 Luchadores Cyber-Ninja Desbloqueables
                </h2>
              </div>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Ver en el juego
                </Button>
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CHARACTERS.map((char) => (
                <div
                  key={char.id}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#0A0E17] p-5 transition-all hover:-translate-y-0.5 hover:border-white/25"
                >
                  <div
                    className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-35"
                    style={{ backgroundColor: char.themeColor }}
                  />
                  <div className="flex items-center gap-4">
                    <img
                      src={`/characters/${char.id}.svg`}
                      alt={char.name}
                      className="h-14 w-14 shrink-0 rounded-xl border border-white/10 bg-black/70 object-contain p-1"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-white">
                        {char.name}
                      </h3>
                      <p
                        className="truncate text-xs font-semibold uppercase tracking-wider"
                        style={{ color: char.themeColor }}
                      >
                        {char.title}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">
                        K.O.: {char.specialName}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
