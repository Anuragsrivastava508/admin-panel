import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: "Budhram | Operations Portal",
  description:
    "Secure operations workspace for Budhram Tour & Travels bookings, fleet, enquiries and payments.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="bg-surface-canvas text-on-surface antialiased selection:bg-gold-subtle selection:text-secondary">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
