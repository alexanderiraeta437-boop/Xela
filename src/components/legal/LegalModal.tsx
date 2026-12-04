"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { acceptLegalTerms } from "@/lib/firestore";
import { LEGAL_ACCEPTED_KEY } from "@/lib/session";
import { APP_VERSION } from "@/lib/version";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export type LegalTab = "terminos" | "privacidad" | "cookies";

interface LegalModalProps {
  /** Modo controlado (ej. desde Landing o Registro). Si se omite, se abre automáticamente si aún no se aceptaron los términos. */
  open?: boolean;
  initialTab?: LegalTab;
  onClose?: () => void;
  onAccept?: () => void;
}

export function LegalModal({
  open,
  initialTab = "terminos",
  onClose,
  onAccept,
}: LegalModalProps) {
  const { user, profile } = useAuth();
  const [autoVisible, setAutoVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  const isControlled = typeof open === "boolean";
  const visible = isControlled ? open : autoVisible;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (isControlled || typeof window === "undefined") return;

    const localAccepted = localStorage.getItem(LEGAL_ACCEPTED_KEY) === "true";
    const profileAccepted = profile?.legalAccepted === true;

    if (!localAccepted && !profileAccepted) {
      setAutoVisible(true);
    }
  }, [isControlled, profile]);

  const handleAccept = async () => {
    if (!isControlled) {
      setAutoVisible(false);
    }
    await acceptLegalTerms(user?.uid);
    onAccept?.();
    onClose?.();
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[8500] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="relative max-h-[88dvh] w-[92vw] max-w-lg overflow-y-auto rounded-2xl border p-4 shadow-2xl animate-xela-modal"
        style={{
          background: "#0A0E17",
          borderColor: "rgba(0, 240, 255, 0.25)",
          boxShadow: "0 0 45px rgba(0, 240, 255, 0.12)",
        }}
      >
        {isControlled && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso legal"
            className="absolute right-4 top-4 rounded-lg border border-white/10 p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <h2
          id="legal-modal-title"
          className="mb-1 font-mono text-lg font-black uppercase tracking-widest text-cyan-400"
        >
          Aviso Legal • Duelo Extremo
        </h2>
        <p className="mb-4 text-xs text-zinc-400">
          Revisa nuestros documentos legales antes de continuar.
        </p>

        {/* Pestañas */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
          {(
            [
              { id: "terminos", label: "Términos" },
              { id: "privacidad", label: "Privacidad" },
              { id: "cookies", label: "Cookies" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "rounded-lg py-1.5 text-xs font-semibold transition-colors",
                activeTab === tab.id
                  ? "bg-cyan-400/20 text-cyan-300"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        <div
          className="mb-5 space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-zinc-300"
          style={{ maxHeight: 220, overflowY: "auto" }}
        >
          {activeTab === "terminos" && (
            <>
              <p className="font-semibold text-white">Términos y Condiciones</p>
              <p>
                Al acceder a Duelo Extremo (Made by Xela) aceptas las reglas de
                conducta justa, la prohibición de trampas, automatización o
                alteración de salas 1v1, y las normas sobre bienes digitales
                (Xela Coins y artefactos virtuales).
              </p>
              <Link
                href="/legal/terminos"
                target="_blank"
                className="inline-block text-cyan-400 underline hover:text-cyan-300"
              >
                Abrir documento completo de Términos →
              </Link>
            </>
          )}

          {activeTab === "privacidad" && (
            <>
              <p className="font-semibold text-white">Política de Privacidad</p>
              <p>
                Guardamos únicamente tu identificador Xela ID, nombre visible,
                correo electrónico y estadísticas de combate (victorias, nivel,
                monedas e inventario) en Firebase para sincronizar tu progreso y
                el ranking global. No vendemos tus datos a terceros.
              </p>
              <Link
                href="/legal/privacidad"
                target="_blank"
                className="inline-block text-cyan-400 underline hover:text-cyan-300"
              >
                Abrir documento completo de Privacidad →
              </Link>
            </>
          )}

          {activeTab === "cookies" && (
            <>
              <p className="font-semibold text-white">Uso de Cookies y Almacenamiento Local</p>
              <p>
                Utilizamos almacenamiento local (IndexedDB y localStorage) y
                cookies esenciales de sesión para permitir el modo offline,
                conservar tu progreso y recordar tus ajustes de audio. No usamos
                cookies publicitarias de terceros.
              </p>
              <Link
                href="/legal/cookies"
                target="_blank"
                className="inline-block text-cyan-400 underline hover:text-cyan-300"
              >
                Abrir documento completo de Cookies →
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleAccept}
          className="w-full rounded-xl py-3 text-sm font-bold uppercase tracking-widest text-white transition-opacity hover:opacity-90"
          style={{
            background: "linear-gradient(90deg, #00F0FF 0%, #0284C7 45%, #FF1E42 100%)",
          }}
        >
          Acepto los Términos, Privacidad y Cookies
        </button>

        <p className="mt-3 text-center text-[10px] text-zinc-500">
          Duelo Extremo — Made by Xela · v{APP_VERSION}
        </p>
      </div>
    </div>
  );
}
