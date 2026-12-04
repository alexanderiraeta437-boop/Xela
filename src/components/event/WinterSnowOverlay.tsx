"use client";

import React from "react";

const FLAKES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + (i % 3) * 2.1) % 98}%`,
  delay: `${(i % 7) * 0.65}s`,
  duration: `${5.5 + (i % 5) * 1.1}s`,
  size: i % 3 === 0 ? 5 : i % 2 === 0 ? 4 : 3,
}));

export function WinterSnowOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-sky-400/10 to-transparent" />
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className="animate-xela-snow absolute -top-3 rounded-full bg-white/75 shadow-[0_0_6px_rgba(186,230,253,0.8)]"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
          }}
        />
      ))}
    </div>
  );
}
