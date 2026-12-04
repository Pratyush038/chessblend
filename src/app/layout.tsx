import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

const display = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"], weight: ["400", "500", "700"] });
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "ChessBlend",
  description: "How chess-compatible are you and your friends? Blend two Chess.com or Lichess players, or find the master who plays like you.",
  openGraph: { siteName: "ChessBlend", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#22211e" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      {/* Extensions (e.g. Video Speed Controller adds "vsc-initialized") edit <body> before React
          hydrates; ignore attribute differences on this one element. */}
      <body className={`${display.variable} ${plex.variable} antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
