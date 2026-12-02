import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ARISE GLOBAL PROPERTIES — Find · Connect · Move Forward",
  description:
    "Verified Indian real-estate marketplace for residential, commercial, industrial, and land properties.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
