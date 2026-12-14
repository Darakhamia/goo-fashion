"use client";

import "./globals.css";
import { Poppins } from "next/font/google";
import { LocaleProvider } from "@/lib/context/locale-context";
import { useEffect } from "react";
import ErrorScreen from "./error-screen";

// The wordmark's font, as in layout.tsx (same options — the same font file).
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-poppins",
  display: "swap",
});

const THEME_KEY = "goo-theme";

/** The same rule as the theme script in layout.tsx: dark unless "light", or "system" on a light OS. */
function prefersDark(): boolean {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === "light") return false;
    if (t === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {}
  return true;
}

/**
 * An error in the root layout itself (G2-161). error.tsx cannot catch it — it
 * lives inside that layout — so without this file Next showed its bare white
 * "Application error: a client-side exception" with no way out (incident
 * 13.12). This replaces the whole document, so it brings its own <html>,
 * styles, language and theme; the screen is error.tsx's (error-screen.tsx).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The saved theme, read only: ThemeProvider would also write its default
  // back to storage on mount, and this screen must not change the choice.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefersDark());
  }, []);

  return (
    <html lang="en" suppressHydrationWarning className={`dark ${poppins.variable}`}>
      <head>
        {/* Rendered on the server when the layout fails there: the saved theme before paint, as in layout.tsx. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('${THEME_KEY}');var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches)||(t!=='light'&&t!=='system');if(!dark)document.documentElement.classList.remove('dark')}catch(e){}})()`,
          }}
        />
      </head>
      <body className="antialiased bg-[var(--background)]">
        <LocaleProvider>
          <main className="min-h-screen flex flex-col justify-center">
            <ErrorScreen error={error} reset={reset} rootLayout />
          </main>
        </LocaleProvider>
      </body>
    </html>
  );
}
