"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Circle, Map } from "lucide-react";
import { useLanguage } from "@/components/language-provider";

type LearningStep = { id: string; level: string; title: string; description: string; href: string };

const steps: LearningStep[] = [
  { id: "foundations", level: "01 · BEGINNER", title: "Read and filter rows", description: "Start with SELECT, WHERE, NULL checks, ordering, and TOP.", href: "#reference-library" },
  { id: "relationships", level: "02 · BEGINNER", title: "Join related tables", description: "Connect employees to departments and learn why LEFT JOIN preserves unmatched rows.", href: "#reference-library" },
  { id: "summaries", level: "03 · BEGINNER", title: "Summarize data", description: "Use COUNT, AVG, GROUP BY, and HAVING to answer business questions.", href: "#practice-exercises" },
  { id: "logic", level: "04 · INTERMEDIATE", title: "Think in sets", description: "Practice subqueries, EXISTS, CASE, CTEs, and safe date ranges.", href: "#practice-exercises" },
  { id: "analytics", level: "05 · ADVANCED", title: "Analyze across rows", description: "Use window functions, running totals, ranking, and recursive CTEs.", href: "#practice-exercises" },
  { id: "production", level: "06 · ADVANCED", title: "Make changes safely", description: "Finish with transactions, parameterization, permissions, indexes, and review discipline.", href: "#connection" },
];

const STORAGE_KEY = "staffsql-learning-path";

export function LearningPath() {
  const { language, t } = useLanguage();
  const [completed, setCompleted] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) setCompleted(saved.filter((value): value is string => typeof value === "string"));
    } catch { setCompleted([]); }
  }, []);

  function toggle(id: string) {
    const next = completed.includes(id) ? completed.filter((value) => value !== id) : [...completed, id];
    setCompleted(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* device storage is optional */ }
  }

  const localizedSteps = language === "ar" ? [
    { id: "foundations", level: "01 · مبتدئ", title: "قراءة الصفوف وتصفيتها", description: "ابدأ بـ SELECT وWHERE وفحص NULL والترتيب وTOP.", href: "#reference-library" },
    { id: "relationships", level: "02 · مبتدئ", title: "ربط الجداول المرتبطة", description: "اربط الموظفين بالأقسام وتعلّم لماذا يحافظ LEFT JOIN على الصفوف غير المطابقة.", href: "#reference-library" },
    { id: "summaries", level: "03 · مبتدئ", title: "تلخيص البيانات", description: "استخدم COUNT وAVG وGROUP BY وHAVING للإجابة عن أسئلة العمل.", href: "#practice-exercises" },
    { id: "logic", level: "04 · متوسط", title: "التفكير بالمجموعات", description: "تدرّب على الاستعلامات الفرعية وEXISTS وCASE وCTE ونطاقات التواريخ الآمنة.", href: "#practice-exercises" },
    { id: "analytics", level: "05 · متقدم", title: "التحليل عبر الصفوف", description: "استخدم دوال النوافذ والمجاميع التراكمية والترتيب وCTE التكراري.", href: "#practice-exercises" },
    { id: "production", level: "06 · متقدم", title: "إجراء التغييرات بأمان", description: "اختم بالمعاملات والمعاملات المربوطة والصلاحيات والفهارس ومراجعة التغييرات.", href: "#connection" },
  ] : steps;

  return <section className="panel learning-path" aria-labelledby="learning-path-title">
    <div className="panel-header">
      <div className="panel-title"><h2 id="learning-path-title"><Map size={16} /> {t("guidedPath")}</h2><span className="mini-label">{t("beginnerAdvanced")}</span></div>
      <span className="count-badge" aria-live="polite">{completed.length}/{localizedSteps.length} {t("steps")}</span>
    </div>
    <p className="learning-intro">{language === "ar" ? "اتبع التسلسل إذا كانت SQL جديدة عليك. " : "Follow the sequence if SQL is new to you. "}{t("stepProgress")}</p>
    <ol className="learning-steps">
      {localizedSteps.map((step, index) => <li className={`learning-step ${completed.includes(step.id) ? "is-done" : ""}`} key={step.id}>
        <button type="button" className="learning-step-check" onClick={() => toggle(step.id)} aria-label={`${completed.includes(step.id) ? "Mark" : "Mark"} ${step.title} ${completed.includes(step.id) ? "not complete" : "complete"}`} aria-pressed={completed.includes(step.id)}>
          {completed.includes(step.id) ? <CheckCircle2 size={18} /> : <Circle size={18} />}
        </button>
        <div className="learning-step-copy"><span className="mini-label">{step.level}</span><h3>{index + 1}. {step.title}</h3><p>{step.description}</p></div>
        <a className="learning-step-link" href={step.href} aria-label={`Open material for ${step.title}`}><ChevronRight size={16} /></a>
      </li>)}
    </ol>
  </section>;
}
