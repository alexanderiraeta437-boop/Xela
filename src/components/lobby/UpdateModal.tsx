"use client";

import React, { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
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
    if (!url) return;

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
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
      <div
        className="relative w-full max-w-sm rounded-2xl border p-6 shadow-2xl"
        style={{
          background: "#0A0E17",
          borderColor: "rgba(0, 240, 255, 0.3)",
          boxShadow: "0 0 40px rgba(0, 240, 255, 0.16)",
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <span
            className="font-mono text-xl font-black tracking-wider"
            style={{ color: "#00F0FF", textShadow: "0 0 12px rgba(0,240,255,0.65)" }}
          >
            ACTUALIZACIÓN DISPONIBLE
          </span>
        </div>

        <p className="mb-1 text-sm text-zinc-300">
          <span className="font-semibold text-white">
            Duelo Extremo v{config.latestVersion}
          </span>{" "}
          está lista para instalarse sin borrar tus datos.
        </p>
        <p className="mb-4 text-xs text-zinc-500">
          Versión instalada: v{APP_VERSION}
        </p>

        {config.changelog && (
          <div
            className="mb-5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-zinc-300"
            style={{ maxHeight: 140, overflowY: "auto" }}
          >
            {config.changelog}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleUpdate}
            className="w-full rounded-xl py-2.5 text-sm font-black uppercase tracking-widest text-black transition-opacity hover:opacity-90"
            style={{
              background: "linear-gradient(90deg, #00F0FF, #38BDF8)",
            }}
          >
            ACTUALIZAR AHORA
          </button>

          {!config.forceUpdate && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="w-full rounded-xl border border-white/10 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
            >
              Más tarde
            </button>
          )}
        </div>

        {config.forceUpdate && (
          <p className="mt-3 text-center text-[11px] text-rose-400">
            Actualización requerida para continuar en línea.
          </p>
        )}
      </div>
    </div>
  );
}
