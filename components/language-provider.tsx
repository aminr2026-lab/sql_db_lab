"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { commonArabic } from "@/lib/i18n-common";

const arabicToEnglish = Object.fromEntries(Object.entries(commonArabic).map(([english, arabic]) => [arabic, english]));

export type Language = "en" | "ar";

type TranslationKey = keyof typeof translations.en;

type LanguageContextValue = {
  language: Language;
  direction: "ltr" | "rtl";
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
  translate: (text: string) => string;
};

const translations = {
  en: {
    skipToContent: "Skip to content",
    employees: "Employees", sqlStudio: "SQL Studio", users: "Users", auditLog: "Audit log", settings: "Settings",
    workspace: "Workspace", northstarStudio: "Northstar Studio", connection: "Connection", serverSideAccess: "Server-side access",
    twoWays: "Two ways to work.", oneSource: "One source of truth.", fictionalDataset: "Fictional dataset", sqlAccount: "SQL account",
    expandNavigation: "Expand navigation", collapseNavigation: "Collapse navigation", closeNavigation: "Close navigation",
    switchToArabic: "Switch to Arabic", switchToEnglish: "Switch to English", arabic: "العربية", english: "English",
    patternsPractice: "Patterns & practice", sqlServerTsql: "SQL SERVER · T-SQL", sqlStudioTitle: "SQL Studio",
    sqlStudioSubtitle: "Learn SQL Server in sequence, practise against fictional examples, and connect a disposable training database only when you are ready.",
    chooseWhere: "Choose where the query lives", serverSideOnly: "Server-side only", storedProcedures: "01 · SSMS stored procedures",
    storedProceduresDescription: "Define schema and vetted procedures in SSMS. Next.js calls named procedures through a least-privilege SQL identity.",
    parameterizedSql: "02 · Next.js parameterized SQL", parameterizedSqlDescription: "Keep fixed SQL statements in server-side repositories. Bind user values with typed parameters through mssql.",
    selectedExecute: "SELECTED · EXECUTE", databaseOwned: "DATABASE-OWNED QUERIES", selectedParameters: "SELECTED · BOUND PARAMETERS", applicationOwned: "APPLICATION-OWNED QUERIES",
    referenceLibrary: "Reference library", findPattern: "Find a pattern…", allExamples: "All examples", copy: "Copy", copyCode: "Copy code", copied: "Copied",
    howToRead: "How to read these examples", practiceNote: "Practice note.", connectSqlServer: "Connect a SQL Server", serverEnvironment: "Server environment",
    guidedPath: "Guided learning path", beginnerAdvanced: "BEGINNER → ADVANCED", steps: "steps", stepProgress: "Your progress is stored only in this browser; it does not represent a database grade.",
    safeDemo: "Safe demo query lab", fictionalReadonly: "FICTIONAL · READ-ONLY", noDatabase: "No database required", demoIntro: "Try the shape of a query immediately. These sample results are fictional and locally defined; this panel does not execute SQL and never connects to a database.",
    sampleResult: "Sample result · not live execution", fictionalTsql: "FICTIONAL T-SQL SHAPE", selectOnly: "SELECT ONLY",
    practiceExercises: "Practice exercises", tasksHints: "TASKS · HINTS & SOLUTIONS", done: "done", resetProgress: "Reset progress", all: "All",
    checkYourself: "Check yourself:", showHint: "Show hint", hideHint: "Hide hint", showSolution: "Show solution", hideSolution: "Hide solution", markComplete: "Mark complete", completed: "Completed",
    quickCheck: "OPTIONAL QUICK CHECK", tryReadonly: "Try the read-only query", browserShape: "Browser shape check", checkHelp: "Paste your SELECT below. StaffSQL checks the main clauses and blocks write/DDL keywords; it does not execute the query or claim to verify live results.",
    checkQueryShape: "Check query shape", goodQueryShape: "Good query shape", keepRefining: "Keep refining", addQuery: "Add a query first", readonlyRequired: "Read-only query required",
    structuralHint: "This is a structural hint, not a live SQL Server result check.", lookFor: "Look for:", onePossible: "ONE POSSIBLE SOLUTION · T-SQL",
    demoMode: "The tab is in fictional demo mode. No SQL Server is connected yet, so to execute SQL Queries go to the MySQL Lab. tab.",
    optionalPractice: "Needs the optional practice schema.", downloadPractice: "Download practice-schema.sql",
  },
  ar: {
    skipToContent: "الانتقال إلى المحتوى",
    employees: "الموظفون", sqlStudio: "استوديو SQL", users: "المستخدمون", auditLog: "سجل التدقيق", settings: "الإعدادات",
    workspace: "مساحة العمل", northstarStudio: "استوديو نورث ستار", connection: "الاتصال", serverSideAccess: "وصول من جهة الخادم",
    twoWays: "طريقتان للعمل.", oneSource: "ومصدر واحد للحقيقة.", fictionalDataset: "بيانات خيالية", sqlAccount: "حساب SQL",
    expandNavigation: "توسيع التنقل", collapseNavigation: "طيّ التنقل", closeNavigation: "إغلاق التنقل",
    switchToArabic: "التبديل إلى العربية", switchToEnglish: "التبديل إلى الإنجليزية", arabic: "العربية", english: "English",
    patternsPractice: "أنماط وتدريب", sqlServerTsql: "SQL SERVER · T-SQL", sqlStudioTitle: "استوديو SQL",
    sqlStudioSubtitle: "تعلّم SQL Server بالتسلسل، وتدرّب على أمثلة خيالية، واتصل بقاعدة تدريب غير إنتاجية عندما تكون مستعداً.",
    chooseWhere: "اختر مكان تنفيذ الاستعلام", serverSideOnly: "من جهة الخادم فقط", storedProcedures: "01 · إجراءات SSMS المخزنة",
    storedProceduresDescription: "عرّف المخطط والإجراءات المعتمدة في SSMS. يستدعي Next.js إجراءات مسماة عبر هوية SQL ذات أقل صلاحيات.",
    parameterizedSql: "02 · SQL المعلّم بالمعاملات في Next.js", parameterizedSqlDescription: "احتفظ بعبارات SQL الثابتة في مستودعات الخادم واربط قيم المستخدم بمعاملات typed عبر mssql.",
    selectedExecute: "محدد · EXECUTE", databaseOwned: "استعلامات يملكها النظام", selectedParameters: "محدد · معاملات مربوطة", applicationOwned: "استعلامات يملكها التطبيق",
    referenceLibrary: "مكتبة المراجع", findPattern: "ابحث عن نمط…", allExamples: "كل الأمثلة", copy: "نسخ", copyCode: "نسخ الكود", copied: "تم النسخ",
    howToRead: "كيفية قراءة هذه الأمثلة", practiceNote: "ملاحظة تدريب.", connectSqlServer: "اتصل بـ SQL Server", serverEnvironment: "بيئة الخادم",
    guidedPath: "مسار تعلّم موجّه", beginnerAdvanced: "مبتدئ ← متقدم", steps: "خطوات", stepProgress: "يُحفظ تقدمك في هذا المتصفح فقط، ولا يمثل درجة في قاعدة البيانات.",
    safeDemo: "مختبر استعلامات تجريبي آمن", fictionalReadonly: "خيالي · للقراءة فقط", noDatabase: "لا تحتاج إلى قاعدة بيانات", demoIntro: "جرّب شكل الاستعلام فوراً. النتائج المعروضة خيالية ومحددة محلياً؛ هذه اللوحة لا تنفذ SQL ولا تتصل بأي قاعدة بيانات.",
    sampleResult: "نتيجة نموذجية · ليست تنفيذاً حياً", fictionalTsql: "شكل T-SQL خيالي", selectOnly: "SELECT فقط",
    practiceExercises: "تمارين تطبيقية", tasksHints: "تمارين · تلميحات وحلول", done: "مكتمل", resetProgress: "إعادة ضبط التقدم", all: "الكل",
    checkYourself: "تحقق بنفسك:", showHint: "عرض التلميح", hideHint: "إخفاء التلميح", showSolution: "عرض الحل", hideSolution: "إخفاء الحل", markComplete: "وضع علامة مكتمل", completed: "مكتمل",
    quickCheck: "فحص سريع اختياري", tryReadonly: "جرّب الاستعلام للقراءة فقط", browserShape: "فحص شكل الاستعلام", checkHelp: "ألصق استعلام SELECT هنا. يفحص StaffSQL العبارات الأساسية ويمنع كلمات الكتابة وDDL؛ لكنه لا ينفذ الاستعلام ولا يدّعي التحقق من النتائج الحية.",
    checkQueryShape: "فحص شكل الاستعلام", goodQueryShape: "شكل الاستعلام جيد", keepRefining: "تابع التحسين", addQuery: "أضف استعلاماً أولاً", readonlyRequired: "يجب أن يكون الاستعلام للقراءة فقط",
    structuralHint: "هذا تلميح بنيوي وليس فحصاً لنتيجة حية من SQL Server.", lookFor: "ابحث عن:", onePossible: "حل واحد ممكن · T-SQL",
    demoMode: "التطبيق في الوضع التجريبي الخيالي. لا يوجد اتصال بـ SQL Server، لذلك لا يمكن لهذا المحرر تنفيذ SQL حالياً.",
    optionalPractice: "يحتاج إلى مخطط التدريب الاختياري.", downloadPractice: "تنزيل practice-schema.sql",
  },
} as const;

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("staffsql-language");
      if (saved === "ar" || saved === "en") setLanguage(saved);
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.language = language;
    try { window.localStorage.setItem("staffsql-language", language); } catch { /* storage unavailable */ }
  }, [language]);
  useEffect(() => {
    const translatePage = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent || parent.closest("code, pre, textarea, script, style, .sql-editor")) continue;
        const current = node.textContent ?? "";
        const next = language === "ar" ? commonArabic[current] : arabicToEnglish[current];
        if (next) node.textContent = next;
      }
      document.querySelectorAll<HTMLElement>("[placeholder], [title], [aria-label]").forEach((element) => {
        for (const attribute of ["placeholder", "title", "aria-label"] as const) {
          const current = element.getAttribute(attribute);
          if (!current) continue;
          const next = language === "ar" ? commonArabic[current] : arabicToEnglish[current];
          if (next) element.setAttribute(attribute, next);
        }
      });
    };
    translatePage();
    const observer = new MutationObserver(translatePage);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [language]);
  const value: LanguageContextValue = useMemo(() => ({
    language,
    direction: (language === "ar" ? "rtl" : "ltr") as "ltr" | "rtl",
    toggleLanguage: () => setLanguage((current) => current === "en" ? "ar" : "en"),
    t: (key: TranslationKey) => translations[language][key],
    translate: (text: string) => language === "ar" ? commonArabic[text] ?? text : text,
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
