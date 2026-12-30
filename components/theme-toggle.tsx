"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";

function readStoredTheme(): string | null {
  try { return window.localStorage.getItem("staffsql-theme"); } catch { return null; }
}

export function ThemeToggle() {
  const { language } = useLanguage();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = readStoredTheme();
    const next = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { window.localStorage.setItem("staffsql-theme", next ? "dark" : "light"); } catch { /* storage unavailable */ }
  }
  const lightLabel = language === "ar" ? "التبديل إلى الوضع الفاتح" : "Switch to light mode";
  const darkLabel = language === "ar" ? "التبديل إلى الوضع الداكن" : "Switch to dark mode";
  return <button className="icon-button theme-toggle" type="button" onClick={toggle} aria-pressed={dark} aria-label={dark ? lightLabel : darkLabel} title={dark ? lightLabel : darkLabel}>{dark ? <Sun size={15} /> : <Moon size={15} />}</button>;
}
