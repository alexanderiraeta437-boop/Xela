import React from "react";
import { GameLogo, type GameLogoSize } from "@/components/ui/GameLogo";

interface LogoProps {
  size?: GameLogoSize;
  showText?: boolean;
  showTagline?: boolean;
  withFrame?: boolean;
  className?: string;
}

/**
 * Re-exporta el emblema SVG oficial de Duelo Extremo (By Xela) manteniendo compatibilidad.
 */
export function Logo({
  size = "sm",
  showText = true,
  showTagline,
  className,
}: LogoProps) {
  const resolvedTagline = showTagline ?? size !== "xs";
  return (
    <GameLogo
      size={size}
      showText={showText}
      showTagline={resolvedTagline}
      className={className}
    />
  );
}
