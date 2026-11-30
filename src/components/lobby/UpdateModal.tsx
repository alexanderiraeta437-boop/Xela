"use client";

import React, { useEffect, useState } from "react";
import { APP_VERSION } from "@/lib/version";
import { getRemoteAppUpdateConfig } from "@/lib/firestore";
import type { AppUpdateConfig } from "@/types";

/** Compara semver: "2.1.0" > "2.0.0" → true */
function isNewerVersion(remote: string, current: string): boolean {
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
    getRemoteAppUpdateConfig()
      .then((cfg) => {
        if (cfg && isNewerVersion(cfg.latestVersion, APP_VERSION)) {
          setConfig(cfg);
        }
      })
      .catch(() => {
        /* Sin internet o sin config → silencio */
      });
  }, []);

  if (!config) return null;
  if (dismissed && !config.forceUpdate) return null;

  const isNative = !!(
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor?.isNativePlatform?.();

  const handleUpdate = async () => {
    const url = config.apkUrl;
    if (!url) return;
    if (isNative) {
      /* Capacitor Browser plugin */
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url });
      } catch {
        window.open(url, "_blank");
      }
    } else {
      window.open(url, "_blank");
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
      <div
        className="relative w-full max-w-sm rounded-2xl border p-6 shadow-2xl"
        style={{
          background: "#0A0A12",
          borderColor: "#00F0FF44",
          boxShadow: "0 0 40px rgba(0,240,255,0.15)",
        }}
      >
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <span
            className="text-2xl font-black font-mono tracking-wider"
            style={{ color: "#00F0FF", textShadow: "0 0 12px #00F0FF" }}
          >
            ACTUALIZACIÓN
          </span>
        </div>

        <p className="mb-1 text-sm text-zinc-300">
          <span className="font-semibold text-white">
            Duelo Extremo v{config.latestVersion}
          </span>{" "}
          ya está disponible.
        </p>
        <p className="mb-4 text-xs text-zinc-500">
          Versión actual: v{APP_VERSION}
        </p>

        {config.changelog && (
          <div
            className="mb-5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-zinc-300"
            style={{ maxHeight: 150, overflowY: "auto" }}
          >
            {config.changelog}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            onClick={handleUpdate}
            className="w-full rounded-xl py-2.5 text-sm font-bold uppercase tracking-widest transition-opacity hover:opacity-90"
            style={{
              background: "linear-gradient(90deg,#00F0FF,#0080FF)",
              color: "#000",
            }}
          >
            Actualizar APK →
          </button>

          {!config.forceUpdate && (
            <button
              onClick={() => setDismissed(true)}
              className="w-full rounded-xl border border-white/10 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
            >
              Recordármelo después
            </button>
          )}
        </div>

        {config.forceUpdate && (
          <p className="mt-3 text-center text-[11px] text-rose-400">
            Esta actualización es obligatoria para continuar jugando.
          </p>
        )}
      </div>
    </div>
  );
}
