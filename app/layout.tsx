import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kash Created Performance Hub",
  description: "Paid media reporting and lead attribution for Kash Created clients.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
