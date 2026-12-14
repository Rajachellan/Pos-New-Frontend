import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HotelPro - All-in-One Hotel Management System",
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
    <html lang="en">
      <body className="antialiased font-sans">
        <AuthProvider>
          <DeploymentAutoRefresh />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
