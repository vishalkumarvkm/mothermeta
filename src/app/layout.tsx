import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ananya — MotherMeta AI | Enterprise Technology Consultant",
  description:
    "Talk to Ananya, MotherMeta's AI Enterprise Technology Consultant & AI Solutions Advisor powered by Pravakta.ai.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-white text-slate-900">{children}</body>
    </html>
  );
}
