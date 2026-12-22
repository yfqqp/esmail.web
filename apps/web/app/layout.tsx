import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "QAMARIYA",
    template: "%s | QAMARIYA"
  },
  description: "QAMARIYA — a personal knowledge, work and creative portfolio.",
  applicationName: "QAMARIYA",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}