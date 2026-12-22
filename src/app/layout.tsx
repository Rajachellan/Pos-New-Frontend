import type { Metadata } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import "./globals.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
  fallback: ["Noto Sans", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
  fallback: ["Noto Sans", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "RazeHost - All-in-One Hotel Management System",
  description: "Manage rooms, reservations, billing, staff, and guest experiences from a single powerful platform built for modern hotels, resorts and restaurant chains.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

import { AuthProvider } from "@/src/app/context/AuthContext";
import DeploymentAutoRefresh from "@/src/app/components/DeploymentAutoRefresh";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolageGrotesque.variable} ${manrope.variable}`}>
      <body className="antialiased font-sans">
        <AuthProvider>
          <DeploymentAutoRefresh />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
