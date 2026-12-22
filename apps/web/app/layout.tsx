import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const siteUrl = "https://yfqqp.github.io/esmail.web";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "QAMARIYA — Esmail Almekhlafi",
    template: "%s | QAMARIYA"
  },
  description: "QAMARIYA — the personal platform of Esmail Almekhlafi, documenting engineering, robotics, artificial intelligence and creative work.",
  applicationName: "QAMARIYA",
  authors: [{ name: "Esmail Almekhlafi" }],
  creator: "Esmail Almekhlafi",
  publisher: "QAMARIYA",
  alternates: {
    canonical: "/en",
    languages: {
      ar: "/ar",
      en: "/en",
      ru: "/ru",
      "x-default": "/en"
    }
  },
  icons: {
    icon: [
      { url: "https://yfqqp.github.io/esmail.web/favicon/favicon.svg", type: "image/svg+xml" },
      { url: "https://yfqqp.github.io/esmail.web/favicon/favicon-32x32.png", sizes: "32x32" }
    ],
    apple: "https://yfqqp.github.io/esmail.web/favicon/apple-touch-icon.png"
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    title: "QAMARIYA — Esmail Almekhlafi",
    description: "Engineering, robotics, artificial intelligence and creative work.",
    siteName: "QAMARIYA",
    locale: "en_US",
    images: [{ url: "https://yfqqp.github.io/esmail.web/assets/brand/og-image.png", width: 1200, height: 630, alt: "QAMARIYA — Esmail Almekhlafi" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "QAMARIYA — Esmail Almekhlafi",
    description: "Engineering, robotics, artificial intelligence and creative work.",
    images: ["https://yfqqp.github.io/esmail.web/assets/brand/og-image.png"]
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}