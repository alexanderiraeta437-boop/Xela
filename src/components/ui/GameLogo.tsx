"use client";

import React, { useId, useState } from "react";
import {
  CHRISTMAS_PROMO_IMAGE_PATH,
  isWinterEventActive,
} from "@/lib/winterEvent";
import { cn } from "@/lib/utils";

export type GameLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface GameLogoProps {
  size?: GameLogoSize;
  showTagline?: boolean;
  showText?: boolean;
  className?: string;
}

const EMBLEM_SIZE_MAP: Record<GameLogoSize, string> = {
  xs: "h-7 w-7",
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-20 w-20 sm:h-24 sm:w-24",
  xl: "h-28 w-28 sm:h-36 sm:w-36",
};

const WORDMARK_SIZE_MAP: Record<GameLogoSize, string> = {
  xs: "h-6",
  sm: "h-8",
  md: "h-10",
  lg: "h-14 sm:h-16",
  xl: "h-16 sm:h-20",
};

/**
 * Emblema hexagonal oficial de Duelo Extremo (Made by Xela).
 * Escudo hexagonal oscuro (#0A0E17) con bisel metálico y filos cruzados en "X" (#00F0FF y #FF1E42).
 */
export function GameEmblem({
  className,
  ariaLabel = "Emblema Duelo Extremo",
}: {
  className?: string;
  ariaLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const [promoError, setPromoError] = useState(false);
  const isChristmas = isWinterEventActive();

  if (isChristmas && !promoError) {
    return (
      <img
        src={CHRISTMAS_PROMO_IMAGE_PATH}
        alt={`${ariaLabel} - Edición Navidad`}
        onError={() => setPromoError(true)}
        className={cn("block shrink-0 object-contain", className)}
      />
    );
  }

  const metalGradId = `metal-${uid}`;
  const bevelGradId = `bevel-${uid}`;
  const cyanBladeId = `cyan-${uid}`;
  const crimsonBladeId = `crimson-${uid}`;
  const shieldFillId = `shield-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className={cn("block shrink-0", className)}
    >
      <defs>
        <linearGradient id={metalGradId} x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="35%" stopColor="#64748B" />
          <stop offset="65%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={bevelGradId} x1="28" y1="20" x2="228" y2="236" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#94A3B8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FF1E42" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id={shieldFillId} x1="128" y1="16" x2="128" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#12192A" />
          <stop offset="55%" stopColor="#0A0E17" />
          <stop offset="100%" stopColor="#06080F" />
        </linearGradient>
        <linearGradient id={cyanBladeId} x1="36" y1="36" x2="216" y2="216" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="40%" stopColor="#00F0FF" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={crimsonBladeId} x1="220" y1="36" x2="40" y2="216" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="40%" stopColor="#FF1E42" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
      </defs>

      {/* Escudo hexagonal exterior con borde biselado metálico */}
      <polygon
        points="128,12 228,68 228,188 128,244 28,188 28,68"
        fill={`url(#${shieldFillId})`}
        stroke={`url(#${metalGradId})`}
        strokeWidth="8"
        strokeLinejoin="miter"
      />

      {/* Bisel interior metálico */}
      <polygon
        points="128,25 216,74 216,182 128,231 40,182 40,74"
        fill="none"
        stroke={`url(#${bevelGradId})`}
        strokeWidth="2.5"
      />

      {/* Placa geométrica sutil de fondo */}
      <polygon
        points="128,44 196,82 196,174 128,212 60,174 60,82"
        fill="#070A12"
        stroke="#1E293B"
        strokeWidth="1.5"
      />

      {/* Filo/Rayo Izquierdo Azul Cian (#00F0FF) */}
      <path
        d="M52 54 L88 54 L144 128 L204 202 L166 202 L116 138 L66 74 Z"
        fill={`url(#${cyanBladeId})`}
      />
      <path
        d="M64 58 L82 58 L136 128 L122 128 Z"
        fill="#E0F2FE"
        opacity="0.7"
      />

      {/* Filo/Rayo Derecho Rojo Carmesí (#FF1E42) */}
      <path
        d="M204 54 L168 54 L112 128 L52 202 L90 202 L140 138 L190 74 Z"
        fill={`url(#${crimsonBladeId})`}
      />
      <path
        d="M192 58 L174 58 L120 128 L134 128 Z"
        fill="#FFE4E6"
        opacity="0.65"
      />

      {/* Núcleo central de choque entre ambos filos */}
      <polygon
        points="128,108 144,128 128,148 112,128"
        fill="#0A0E17"
        stroke="#F8FAFC"
        strokeWidth="2.5"
      />
      <polygon points="128,118 135,128 128,138 121,128" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Logotipo SVG completo y 100% responsive para DUELO EXTREMO (Made by Xela).
 */
export function GameLogo({
  size = "sm",
  showTagline = true,
  showText = true,
  className,
}: GameLogoProps) {
  const uid = useId().replace(/:/g, "");
  const titaniumId = `titanium-${uid}`;
  const fireId = `fire-${uid}`;

  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-2.5 sm:gap-3 select-none",
        className
      )}
    >
      <GameEmblem className={EMBLEM_SIZE_MAP[size]} />

      {showText && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 360 92"
          preserveAspectRatio="xMinYMid meet"
          fill="none"
          role="img"
          aria-label="Duelo Extremo by Xela"
          className={cn("w-auto max-w-full shrink-0", WORDMARK_SIZE_MAP[size])}
        >
          <defs>
            <linearGradient id={titaniumId} x1="0" y1="6" x2="0" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={fireId} x1="0" y1="42" x2="320" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7A00" />
              <stop offset="45%" stopColor="#FF1E42" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
          </defs>

          {/* Corte geométrico de acento */}
          <polygon points="0,35 12,12 18,12 6,35" fill="#00F0FF" />

          {/* DUELO en blanco titanio geométrico */}
          <text
            x="24"
            y="36"
            fill={`url(#${titaniumId})`}
            fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
            fontWeight="900"
            fontSize="34"
            letterSpacing="7"
            transform="skewX(-8)"
          >
            DUELO
          </text>

          {/* EXTREMO en degradado fuego/carmesí */}
          <text
            x="20"
            y="70"
            fill={`url(#${fireId})`}
            fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
            fontWeight="900"
            fontSize="33"
            letterSpacing="5.5"
            transform="skewX(-8)"
          >
            EXTREMO
          </text>

          {/* Sello discreto BY XELA */}
          {showTagline && (
            <g>
              <rect x="20" y="79" width="28" height="2" fill="#00F0FF" opacity="0.8" />
              <text
                x="56"
                y="84"
                fill="#94A3B8"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
                fontSize="11.5"
                letterSpacing="4.5"
              >
                BY XELA
              </text>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

export default GameLogo;
