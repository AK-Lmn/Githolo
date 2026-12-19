import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "githolo",
  description: "Turn a GitHub username into a shareable 3D tilt card.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="flex min-h-dvh flex-col antialiased">
        <header className="flex items-center justify-between border-b px-5 py-4 sm:px-10 sm:py-5">
          <Link href="/" className="text-wordmark font-bold">
            githolo
          </Link>
          <a
            href="https://github.com/AK-Lmn/Githolo"
            className="text-small text-muted-foreground hover:text-foreground"
          >
            Source on GitHub
          </a>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-[15px] py-8 sm:px-10 sm:py-12">
          {children}
        </main>
        <footer className="p-6 text-center font-mono text-2xs text-muted-foreground">
          Data from the GitHub API. Cached for 6 hours.
        </footer>
      </body>
    </html>
  );
}
