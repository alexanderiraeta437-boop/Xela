"use client";

import React, { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Download, ShieldAlert, Sparkles, Zap } from "lucide-react";
import { GameEmblem } from "@/components/ui/GameLogo";
import { APP_VERSION } from "@/lib/version";
import { getRemoteAppUpdateConfig } from "@/lib/firestore";
import type { AppUpdateConfig } from "@/types";

/** Compara semver: "2.1.0" > "2.0.0" → true */
export function isNewerVersion(remote: string, current: string): boolean {
  const parse = (v: string) => v.split(".").map((n) => parseInt(n, 10) || 0);
  const [rMaj, rMin, rPat] = parse(remote);
  const [cMaj, cMin, cPat] = parse(current);
  if (rMaj !== cMaj) return rMaj > cMaj;
  if (rMin !== cMin) return rMin > cMin;
  return rPat > cPat;
}

export function UpdateModal() {
  const [config, setConfig] = useState<AppUpdateConfig | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [opening, setOpening] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!Capacitor.isNativePlatform()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let cancelled = false;
    getRemoteAppUpdateConfig()
      .then((cfg) => {
        if (!cancelled && cfg && isNewerVersion(cfg.latestVersion, APP_VERSION)) {
          setConfig(cfg);
        }
      })
      .catch(() => {
        /* Sin internet o sin config → permitir jugar offline sin bloqueos */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!config) return null;
  if (dismissed && !config.forceUpdate) return null;

  const handleUpdate = async () => {
    const url = config.apkUrl;
    if (!url || opening) return;

    setOpening(true);
    setDownloadProgress(0);
    setDownloadStatus("Conectando con el servidor oficial...");

    try {
      // Descarga con barra de progreso (0% a 100%) cuando CORS/red lo permiten
      const res = await fetch(url);
      if (res.ok && res.body) {
        const total = Number(res.headers.get("content-length") || 0);
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        setDownloadStatus("Descargando instalador oficial...");
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.length;
            if (total > 0) {
              setDownloadProgress(Math.min(99, Math.round((received / total) * 100)));
            } else {
              setDownloadProgress((prev) => Math.min(95, (prev ?? 0) + 5));
            }
          }
        }
        setDownloadProgress(100);
        setDownloadStatus("Descarga completa. Abriendo instalador del sistema...");

        if (!Capacitor.isNativePlatform()) {
          const blob = new Blob(chunks as BlobPart[], {
            type: "application/vnd.android.package-archive",
          });
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = `DueloExtremo-v${config.latestVersion}.apk`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
          return;
        }
      }
    } catch {
      // Si CORS o la red impiden streaming en WebView, mostramos progreso y abrimos el instalador nativo
      setDownloadProgress(100);
      setDownloadStatus("Abriendo instalador oficial en tu dispositivo...");
    }

    try {
      if (Capacitor.isNativePlatform()) {
        try {
          const { Browser } = await import("@capacitor/browser");
          await Browser.open({ url });
          return;
        } catch {
          // Respaldo si falla el plugin Browser
        }
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/85 px-4 backdrop-blur-md"
    >
      {/* Marco con borde degradado cian / dorado estilo arcade */}
      <div
        className="animate-xela-modal relative w-full max-w-md rounded-2xl p-[1.5px]"
        style={{
          background:
            "linear-gradient(135deg, #00F0FF 0%, #38BDF8 32%, #FACC15 68%, #F59E0B 100%)",
          boxShadow:
            "0 0 38px rgba(0, 240, 255, 0.24), 0 0 26px rgba(250, 204, 21, 0.16)",
        }}
      >
        <div
          className="relative overflow-hidden rounded-[15px] p-6"
          style={{ backgroundColor: "#0A0F1D" }}
        >
          {/* Resplandor superior arcade */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-40"
            style={{
              background:
                "radial-gradient(ellipse at top, rgba(0,240,255,0.28) 0%, rgba(250,204,21,0.08) 45%, transparent 75%)",
            }}
          />

          {/* Esquinas decorativas cian/dorado */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2.5 h-3 w-3 border-l-2 border-t-2 border-cyan-400/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2.5 h-3 w-3 border-r-2 border-t-2 border-amber-400/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-amber-400/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b-2 border-r-2 border-cyan-400/80"
          />

          {/* Encabezado con ícono oficial del juego */}
          <div className="relative mb-4 flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-[#070B16] p-2"
              style={{
                boxShadow:
                  "inset 0 0 14px rgba(0, 240, 255, 0.15), 0 0 18px rgba(250, 204, 21, 0.14)",
              }}
            >
              <GameEmblem className="h-12 w-12" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5">
                <Zap className="h-3 w-3 text-amber-300" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  DUELO EXTREMO • ARCADE
                </span>
              </div>

              <h2
                id="update-modal-title"
                className="font-mono text-lg font-black uppercase tracking-wider text-white sm:text-xl"
                style={{
                  textShadow: "0 0 14px rgba(0, 240, 255, 0.45)",
                }}
              >
                ACTUALIZACIÓN DISPONIBLE
              </h2>
            </div>
          </div>

          {/* Comparativa de versiones */}
          <div className="mb-4 flex items-center justify-between rounded-xl border border-cyan-400/20 bg-[#060913] px-3.5 py-2.5">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">
                Instalada
              </p>
              <p className="font-mono text-xs font-semibold text-zinc-300">
                v{APP_VERSION}
              </p>
            </div>
            <div className="font-mono text-xs font-bold text-amber-400">→</div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-cyan-300/80">
                Nueva versión
              </p>
              <p className="font-mono text-sm font-black text-amber-300">
                v{config.latestVersion}
              </p>
            </div>
          </div>

          <p className="mb-4 text-xs leading-relaxed text-zinc-300">
            Actualización oficial de Duelo Extremo. Al terminar la descarga, confirma
            la instalación en tu dispositivo cuando Android lo solicite (no perderás
            tu progreso ni tus monedas).
          </p>

          {downloadProgress !== null && (
            <div className="mb-4 rounded-xl border border-cyan-400/35 bg-[#060913] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-cyan-300">Actualizando Duelo Extremo</span>
                <span className="font-mono text-amber-300">{downloadProgress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 transition-all duration-200"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">{downloadStatus}</p>
            </div>
          )}

          {/* Lista de novedades desde apps_config/duelo_extremo.releaseNotes */}
          {config.releaseNotes.length > 0 && (
            <div className="mb-5 rounded-xl border border-amber-400/25 bg-[#060913]/90 p-3.5">
              <div className="mb-2 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  Novedades
                </span>
              </div>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1 text-xs leading-relaxed text-zinc-200">
                {config.releaseNotes.map((note, idx) => (
                  <li key={`${idx}-${note.slice(0, 24)}`} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_6px_#00F0FF]"
                    />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Botón principal de descarga */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleUpdate}
              disabled={opening}
              className="group relative flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3.5 font-mono text-sm font-black uppercase tracking-widest text-[#050811] transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
              style={{
                background:
                  "linear-gradient(90deg, #00F0FF 0%, #38BDF8 45%, #FACC15 100%)",
                boxShadow:
                  "0 0 22px rgba(0, 240, 255, 0.35), 0 0 14px rgba(250, 204, 21, 0.25)",
              }}
            >
              <Download className="h-5 w-5 shrink-0 stroke-[2.5]" />
              <span>
                {opening ? "ABRIENDO DESCARGA..." : "DESCARGAR NUEVA VERSIÓN"}
              </span>
            </button>

            {!config.forceUpdate && (
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="w-full rounded-xl border border-white/10 bg-white/[0.02] py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-cyan-400/30 hover:text-white"
              >
                Más tarde
              </button>
            )}
          </div>

          {config.forceUpdate && (
            <div className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-amber-300/90">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Actualización obligatoria para continuar en línea.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
