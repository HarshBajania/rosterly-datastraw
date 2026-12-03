import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rosterly | Smart roster planning",
  description: "Plan coverage, resolve conflicts, and publish reliable monthly rosters.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
