"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { acceptLegalTerms } from "@/lib/firestore";
import { useAuth } from "@/hooks/useAuth";

const LEGAL_KEY = "duelo_extremo_legal_accepted";

export function LegalModal() {
  const { user, profile } = useAuth();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const localAccepted = localStorage.getItem(LEGAL_KEY) === "true";
    const profileAccepted = profile?.legalAccepted === true;

    if (!localAccepted && !profileAccepted) {
      setVisible(true);
    }
  }, [profile]);

  const handleAccept = async () => {
    setVisible(false);
    await acceptLegalTerms(user?.uid);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[8500] flex items-end justify-center sm:items-center bg-black/70 backdrop-blur-sm px-4 pb-4 sm:pb-0">
      <div
        className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
        style={{
          background: "#0A0A12",
          borderColor: "#DC143C44",
          boxShadow: "0 0 40px rgba(220,20,60,0.12)",
        }}
      >
        {/* Title */}
        <h2
          className="mb-1 font-mono text-lg font-black uppercase tracking-widest"
          style={{ color: "#DC143C", textShadow: "0 0 10px #DC143C88" }}
        >
          Aviso Legal
        </h2>
        <p className="mb-4 text-xs text-zinc-400">
          Antes de continuar, debes aceptar nuestros términos.
        </p>

        {/* Summary */}
        <div
          className="mb-5 space-y-2 rounded-xl border border-white/10 bg-white/5 p-4 text-xs leading-relaxed text-zinc-300"
          style={{ maxHeight: 220, overflowY: "auto" }}
        >
          <p>
            <span className="font-semibold text-white">
              Términos y Condiciones:
            </span>{" "}
            Al usar Duelo Extremo aceptas las reglas de uso, la prohibición de
            trampas y las condiciones de los contenidos digitales. El juego es
            de uso personal y no comercial.
          </p>
          <p>
            <span className="font-semibold text-white">
              Política de Privacidad:
            </span>{" "}
            Recopilamos nombre de usuario, correo y datos de partida para
            mantener tu progreso y el ranking global. No vendemos tus datos a
            terceros.
          </p>
          <p>
            <span className="font-semibold text-white">
              Política de Cookies:
            </span>{" "}
            Usamos almacenamiento local (IndexedDB / localStorage) para guardar
            tu sesión y progreso offline. No usamos cookies de publicidad.
          </p>
          <div className="mt-2 flex flex-wrap gap-3 text-cyan-400">
            <Link
              href="/legal/terminos"
              target="_blank"
              className="underline hover:text-cyan-300"
            >
              Leer Términos
            </Link>
            <Link
              href="/legal/privacidad"
              target="_blank"
              className="underline hover:text-cyan-300"
            >
              Leer Privacidad
            </Link>
            <Link
              href="/legal/cookies"
              target="_blank"
              className="underline hover:text-cyan-300"
            >
              Leer Cookies
            </Link>
          </div>
        </div>

        {/* Accept button */}
        <button
          onClick={handleAccept}
          className="w-full rounded-xl py-3 text-sm font-bold uppercase tracking-widest transition-opacity hover:opacity-90"
          style={{
            background: "linear-gradient(90deg,#DC143C,#8B0000)",
            color: "#fff",
          }}
        >
          Acepto los Términos, Privacidad y Cookies
        </button>

        <p className="mt-3 text-center text-[10px] text-zinc-600">
          Duelo Extremo — Made by Xela · v2.0.0
        </p>
      </div>
    </div>
  );
}
