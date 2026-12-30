"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, ShieldAlert } from "lucide-react";
import type { SqlExercise } from "@/lib/sql-catalog/exercises";
import { checkSqlAttempt } from "@/lib/sql-catalog/checker";
import { useLanguage } from "@/components/language-provider";

export function SqlAnswerCheck({ exercise, onPassedAction }: { exercise: SqlExercise; onPassedAction: () => void }) {
  const { t } = useLanguage();
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<ReturnType<typeof checkSqlAttempt> | null>(null);
  return <div className="answer-check" aria-label={`${t("quickCheck")} · ${exercise.title}`}>
    <div className="answer-check-heading"><div><span className="mini-label">{t("quickCheck")}</span><h4>{t("tryReadonly")}</h4></div><span className="answer-check-badge"><ClipboardCheck size={12} /> {t("browserShape")}</span></div>
    <p className="answer-check-help">{t("checkHelp")}</p>
    <textarea className="answer-check-editor" value={answer} onChange={(event) => { setAnswer(event.target.value); setFeedback(null); }} placeholder="SELECT ..." spellCheck={false} autoCapitalize="off" autoCorrect="off" />
    <div className="answer-check-actions"><button type="button" className="button button-primary" onClick={() => setFeedback(checkSqlAttempt(exercise, answer))}>{t("checkQueryShape")}</button>{feedback?.ok && <button type="button" className="button" onClick={onPassedAction}><CheckCircle2 size={13} /> {t("markComplete")}</button>}</div>
    {feedback && <div className={`answer-check-feedback ${feedback.ok ? "success" : ""}`} role="status"><span className="answer-check-feedback-icon">{feedback.ok ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}</span><span><strong>{feedback.title}</strong><br />{feedback.message}{feedback.missing.length > 0 && <><br /><small>Look for: {feedback.missing.join(", ")}</small></>}</span></div>}
  </div>;
}
