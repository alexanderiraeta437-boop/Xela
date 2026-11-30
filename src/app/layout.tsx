import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { AndroidBackHandler } from "@/components/layout/AndroidBackHandler";

export const metadata: Metadata = {
  metadataBase: new URL("https://xela-omega.vercel.app"),
  title: {
    default:
      "Duelo Extremo | Juego de Peleas 1v1 Online y Offline - Made by Xela",
    template: "%s | Duelo Extremo",
  },
  description:
    "Duelo Extremo es el juego de peleas 1v1 online y offline creado por Xela. Combate en tiempo real, luchadores únicos, ranking global y modo APK Android.",
  keywords: [
    "duelo extremo",
    "juego de peleas",
    "1v1",
    "fighting game",
    "xela",
    "android",
    "offline",
    "phaser",
    "multijugador",
  ],
  openGraph: {
    title: "Duelo Extremo | Made by Xela",
    description:
      "Juego de peleas 1v1 online y offline. Combate en tiempo real, ranking global, 8 luchadores únicos.",
    url: "https://xela-omega.vercel.app",
    type: "website",
    images: [{ url: "/logo/xela-logo.svg", width: 512, height: 512 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Duelo Extremo | Made by Xela",
    description: "Juego de peleas 1v1 online y offline hecho por Xela",
  },
  alternates: {
    canonical: "https://xela-omega.vercel.app",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo/xela-logo.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#050507",
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: "Duelo Extremo",
  alternateName: "Duelo Extremo Made by Xela",
  description:
    "Juego de peleas 1v1 online y offline con ranking global, 8 luchadores únicos y modo APK Android. Creado por Xela.",
  url: "https://xela-omega.vercel.app",
  applicationCategory: "Game",
  operatingSystem: "Web, Android",
  author: {
    "@type": "Person",
    name: "Xela",
  },
  genre: ["Fighting", "Action"],
  numberOfPlayers: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2 },
  gamePlatform: ["Web", "Android"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <head>
        <Script
          id="json-ld-videogame"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-[#050507] font-sans text-white antialiased">
        <AuthProvider>
          <AndroidBackHandler />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
