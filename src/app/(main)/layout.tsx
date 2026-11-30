import React from "react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MainAudioManager } from "@/components/layout/MainAudioManager";
import { LegalModal } from "@/components/legal/LegalModal";
import { UpdateModal } from "@/components/lobby/UpdateModal";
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
      <UpdateModal />
      <LandscapeGuard />
      <div className="flex min-h-screen flex-col bg-[#050507]">
        <Navbar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <Footer />
      </div>
    </AuthGuard>
  );
}
