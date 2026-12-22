import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://qamariya.com"),
  title: {
    default: "QAMARIYA",
    template: "%s | QAMARIYA"
  },
  description: "QAMARIYA — a personal knowledge, work and creative portfolio.",
  applicationName: "QAMARIYA",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}