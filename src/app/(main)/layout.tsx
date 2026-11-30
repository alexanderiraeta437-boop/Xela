import React from "react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { GameShell } from "@/components/layout/GameShell";
import { MainAudioManager } from "@/components/layout/MainAudioManager";
import { LegalModal } from "@/components/legal/LegalModal";
import { LandscapeGuard } from "@/components/layout/LandscapeGuard";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <MainAudioManager />
      <LegalModal />
      <LandscapeGuard />
      <GameShell>{children}</GameShell>
    </AuthGuard>
  );
}
