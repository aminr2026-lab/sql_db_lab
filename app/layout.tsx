import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./design-refresh.css";
import { LanguageProvider } from "@/components/language-provider";
import { SkipLink } from "@/components/skip-link";

export const metadata: Metadata = {
  title: { default: "StaffSQL — Employee management", template: "%s · StaffSQL" },
  description: "Employee operations and SQL Server patterns, with stored-procedure and parameterized-query approaches side by side.",
  icons: { icon: "/staffsql-logo.svg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f7f5" }, { media: "(prefers-color-scheme: dark)", color: "#14171d" }] };

const themeInit = `try{var t=localStorage.getItem("staffsql-theme");if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)t="dark";document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){}`;
const languageInit = `try{var l=localStorage.getItem("staffsql-language");if(l==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl";document.documentElement.dataset.language="ar"}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: languageInit }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap" />
      </head>
      <body><LanguageProvider><SkipLink />{children}</LanguageProvider></body>
    </html>
  );
}
