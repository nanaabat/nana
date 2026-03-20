import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Esi — The design time machine",
  description:
    "Every world deserves memory. Track, manage, and restore every version of your creative work.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className="antialiased"
        style={{ fontFamily: "system-ui, sans-serif" }}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
