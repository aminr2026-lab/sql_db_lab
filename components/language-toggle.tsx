"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/components/language-provider";

export function LanguageToggle() {
  const { language, toggleLanguage, t } = useLanguage();
  const nextLabel = language === "en" ? t("switchToArabic") : t("switchToEnglish");
  return <button className="icon-button language-toggle" type="button" onClick={toggleLanguage} aria-label={nextLabel} title={nextLabel} aria-pressed={language === "ar"}>
    <Languages size={15} />
    <span aria-hidden="true">{language === "en" ? "AR" : "EN"}</span>
  </button>;
}
