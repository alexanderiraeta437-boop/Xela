"use client";

import React from "react";
import type { FighterSkin } from "@/lib/skins";
import { getSkinById } from "@/lib/skins";
import { cn } from "@/lib/utils";

interface FighterPreviewProps {
  fighterId: string;
  skin?: FighterSkin;
  skinId?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
  animateIdle?: boolean;
  grayscale?: boolean;
}

/**
 * Renderiza el luchador con su paleta de skin, aura y accesorios reales
 * (gorro navideño con borla blanca, corona glacial, halo dorado y bufanda)
 * visibles en lobby, tarjetas, modales y previsualizaciones.
 */
export function FighterPreview({
  fighterId,
  skin,
  skinId,
  alt,
  className,
  imgClassName,
  animateIdle = false,
  grayscale = false,
}: FighterPreviewProps) {
  const activeSkin = skin ?? getSkinById(fighterId, skinId);
  const isCustom = activeSkin.rarity !== "base";
  const isGreenFestive = fighterId === "echo";
  const hatColor = isGreenFestive ? "#059669" : "#DC2626";
  const hatDark = isGreenFestive ? "#064E3B" : "#991B1B";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center select-none",
        animateIdle && "animate-fighter-idle",
        className
      )}
    >
      {/* Aura trasera de la skin */}
      {isCustom && !grayscale && (
        <div
          className="pointer-events-none absolute inset-1 rounded-full opacity-45 blur-md"
          style={{
            background: `radial-gradient(circle, ${activeSkin.auraColor}66 0%, ${activeSkin.primaryColor}33 55%, transparent 80%)`,
          }}
        />
      )}

      {/* Imagen base del luchador con tinte de skin */}
      <img
        src={`/characters/${fighterId}.svg`}
        alt={alt ?? activeSkin.name}
        className={cn(
          "relative z-10 h-full w-full object-contain",
          grayscale && "grayscale opacity-60",
          imgClassName
        )}
        style={
          grayscale
            ? undefined
            : isCustom
              ? {
                  filter: `drop-shadow(0 0 8px ${activeSkin.auraColor})`,
                }
              : undefined
        }
      />

      {/* Capa de tinte de color de ropa/armadura para distinguir claramente cada skin */}
      {isCustom && !grayscale && (
        <div
          className="pointer-events-none absolute inset-2 z-10 rounded-full mix-blend-color opacity-45"
          style={{ backgroundColor: activeSkin.primaryColor }}
        />
      )}

      {/* Accesorios reales dibujados sobre el personaje */}
      {!grayscale && activeSkin.accessory === "santaHat" && (
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Gorro de Navidad rojo o verde con punta blanca */}
          <path
            d="M 28 24 Q 44 -4 72 8 Q 62 18 66 25 Z"
            fill={hatColor}
            stroke={hatDark}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Borde blanco peludo */}
          <rect
            x="24"
            y="20"
            width="45"
            height="10"
            rx="5"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          {/* Borla / punta blanca */}
          <circle
            cx="74"
            cy="10"
            r="6.5"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          {/* Bufanda invernal */}
          <path
            d="M 33 52 Q 50 58 67 52 L 65 59 Q 50 64 35 59 Z"
            fill={hatColor}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <path
            d="M 55 57 L 64 74 L 56 76 L 49 59 Z"
            fill={hatColor}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        </svg>
      )}

      {!grayscale && activeSkin.accessory === "frostCrown" && (
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Corona de hielo cristalina */}
          <polygon
            points="28,24 33,6 43,17 50,2 57,17 67,6 72,24"
            fill="#A5F3FC"
            stroke="#0284C7"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="15" r="3" fill="#FFFFFF" />
          {/* Bufanda glacial */}
          <path
            d="M 33 52 Q 50 58 67 52 L 65 59 Q 50 64 35 59 Z"
            fill="#0EA5E9"
            stroke="#E0F2FE"
            strokeWidth="1.4"
          />
        </svg>
      )}

      {!grayscale && activeSkin.accessory === "goldHalo" && (
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Halo / Corona energética */}
          <ellipse
            cx="50"
            cy="10"
            rx="22"
            ry="6"
            fill="none"
            stroke={activeSkin.accentColor}
            strokeWidth="4"
          />
          <ellipse
            cx="50"
            cy="10"
            rx="22"
            ry="6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {activeSkin.isWinterExclusive && (
            <path
              d="M 33 52 Q 50 58 67 52 L 65 59 Q 50 64 35 59 Z"
              fill={activeSkin.primaryColor}
              stroke={activeSkin.accentColor}
              strokeWidth="1.4"
            />
          )}
        </svg>
      )}
    </div>
  );
}
