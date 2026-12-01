import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { AndroidBackHandler } from "@/components/layout/AndroidBackHandler";

export const metadata: Metadata = {
  metadataBase: new URL("https://xela-omega.vercel.app"),
  title: {
    default: "Duelo Extremo | Juego de Peleas 1v1 Arcade Online y APK Android",
    template: "%s | Duelo Extremo",
  },
  description:
    "Descarga la APK o juega gratis en línea Duelo Extremo. Combates 1v1 en tiempo real, luchadores cyber-ninja, modo sin internet y ranking global. Creado por Xela.",
  keywords: [
    "Duelo Extremo",
    "juego de peleas 1v1",
    "descargar apk peleas",
    "juego arcade android",
    "juegos web gratis",
    "Xela",
  ],
  verification: {
    google: "e12f049cc7e34e29",
  },
  openGraph: {
    title: "Duelo Extremo | Juego de Peleas 1v1 Arcade Online y APK Android",
    description:
      "Descarga la APK o juega gratis en línea Duelo Extremo. Combates 1v1 en tiempo real, luchadores cyber-ninja, modo sin internet y ranking global.",
    url: "https://xela-omega.vercel.app",
    siteName: "Duelo Extremo",
    locale: "es_MX",
    type: "website",
    images: [
      {
        url: "/logo/xela-logo.svg",
        width: 512,
        height: 512,
        alt: "Duelo Extremo - Emblema Oficial",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Duelo Extremo | Juego de Peleas 1v1 Arcade Online y APK Android",
    description:
      "Combates 1v1 en tiempo real, luchadores cyber-ninja, modo offline y ranking global. Creado por Xela.",
    images: ["/logo/xela-logo.svg"],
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
  viewportFit: "cover",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: "Duelo Extremo",
  alternateName: "Duelo Extremo - Made by Xela",
  description:
    "Descarga la APK o juega gratis en línea Duelo Extremo. Combates 1v1 en tiempo real, luchadores cyber-ninja, modo sin internet y ranking global. Creado por Xela.",
  url: "https://xela-omega.vercel.app",
  image: "https://xela-omega.vercel.app/logo/xela-logo.svg",
  applicationCategory: "Game",
  operatingSystem: "Android, Web Browser",
  author: {
    "@type": "Person",
    name: "Xela",
  },
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
  },
  genre: ["Fighting", "Arcade", "Action"],
  numberOfPlayers: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2 },
  gamePlatform: ["Web Browser", "Android"],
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
