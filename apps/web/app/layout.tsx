import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://yfqqp.github.io/esmail.web/"),
  title: {
    default: "QAMARIYA — Esmail Almekhlafi",
    template: "%s | QAMARIYA"
  },
  description: "QAMARIYA — a multilingual personal platform for projects, learning and achievements.",
  applicationName: "QAMARIYA",
  openGraph: {
    type: "website",
    siteName: "QAMARIYA",
    images: [{ url: "/assets/brand/og-image.png", width: 1200, height: 630 }]
  },
  twitter: {
    card: "summary_large_image",
    images: ["/assets/brand/og-image.png"]
  },
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}