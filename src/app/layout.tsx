import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Riposte — battlecards that keep themselves current",
  description:
    "Riposte watches your competitors and rewrites your sales battlecards automatically. Objection handling, landmines and pricing intel, always up to date. No analyst required.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
