"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Circle, Clipboard, Download, Eye, EyeOff, Lightbulb, RotateCcw, Target } from "lucide-react";
import { sqlExercises } from "@/lib/sql-catalog/exercises";
import { sqlLevels, type SqlLevel } from "@/lib/sql-catalog";
import { readOnlyExerciseIds } from "@/lib/sql-catalog/checker";
import { SqlAnswerCheck } from "@/components/sql-answer-check";
import { useLanguage } from "@/components/language-provider";

const levelOptions: Array<SqlLevel | "All"> = ["All", ...sqlLevels];
const STORAGE_KEY = "staffsql-exercise-progress";

function loadDone(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const known = new Set(sqlExercises.map((exercise) => exercise.id));
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string" && known.has(id)) : [];
  } catch {
    return [];
  }
}

function saveDone(ids: string[]) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* storage unavailable: progress lasts for this visit only */ }
}

export function SqlExercises() {
  const { t } = useLanguage();
  const [level, setLevel] = useState<SqlLevel | "All">("All");
  const [selectedId, setSelectedId] = useState(sqlExercises[0].id);
  const [done, setDone] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setDone(loadDone()); }, []);

  const visible = useMemo(() => sqlExercises.filter((exercise) => level === "All" || exercise.level === level), [level]);
  const selected = visible.find((exercise) => exercise.id === selectedId) ?? visible[0];
  const completed = done.length;
  const total = sqlExercises.length;

  function choose(id: string) {
    setSelectedId(id);
    setShowHint(false);
    setShowSolution(false);
  }

  function toggleDone(id: string) {
    const next = done.includes(id) ? done.filter((value) => value !== id) : [...done, id];
    setDone(next);
    saveDone(next);
  }

  function resetProgress() {
    if (!window.confirm("Clear all exercise progress on this device?")) return;
    setDone([]);
    saveDone([]);
  }

  async function copySolution() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.solution);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return <section className="panel exercises-panel" id="practice-exercises" aria-labelledby="exercises-title">
    <div className="panel-header">
      <div className="panel-title"><h2 id="exercises-title"><Target size={16} /> {t("practiceExercises")}</h2><span className="mini-label">{sqlExercises.length} {t("tasksHints")}</span></div>
      <span className="count-badge" aria-live="polite">{completed}/{total} {t("done")}</span>
    </div>
    <div className="exercises-body">
      <div className="exercise-progress"><progress value={completed} max={total} aria-label={t("practiceExercises")} /><button type="button" className="button button-quiet exercise-reset" onClick={resetProgress} disabled={completed === 0}><RotateCcw size={12} />{t("resetProgress")}</button></div>
      <div className="exercise-levels" role="group" aria-label="Filter by level">
        {levelOptions.map((item) => <button key={item} type="button" className={`exercise-level ${level === item ? "active" : ""}`} aria-pressed={level === item} onClick={() => { setLevel(item); const first = sqlExercises.find((exercise) => item === "All" || exercise.level === item); if (first) choose(first.id); }}>{item === "All" ? t("all") : item}</button>)}
      </div>
      <div className="exercise-layout">
        <ul className="exercise-list" aria-label="Exercises">
          {visible.map((exercise) => <li key={exercise.id}><button type="button" className={`exercise-item ${selected?.id === exercise.id ? "active" : ""}`} aria-current={selected?.id === exercise.id ? "true" : undefined} onClick={() => choose(exercise.id)}>
            {done.includes(exercise.id) ? <CheckCircle2 size={14} className="exercise-done" aria-label="Completed" /> : <Circle size={14} aria-label="Not completed" />}
            <span><strong>{exercise.title}</strong><small>{exercise.level} · {exercise.topic}{exercise.needsPractice ? " · needs practice schema" : ""}</small></span>
          </button></li>)}
        </ul>
        {selected && <article className="exercise-detail">
          <div className="mini-label">{selected.level.toUpperCase()} · {selected.topic.toUpperCase()}</div>
          <h3>{selected.title}</h3>
          <p>{selected.prompt}</p>
          {selected.needsPractice && <p className="exercise-requires">Needs the optional practice schema. <a href="/api/setup-script?mode=practice"><Download size={11} /> Download practice-schema.sql</a> and run it after the core setup script.</p>}
          <p className="exercise-expected"><strong>{t("checkYourself")}</strong> {selected.expected}</p>
          <div className="exercise-actions">
            <button type="button" className="button" aria-expanded={showHint} onClick={() => setShowHint((value) => !value)}><Lightbulb size={13} />{showHint ? t("hideHint") : t("showHint")}</button>
            <button type="button" className="button" aria-expanded={showSolution} onClick={() => setShowSolution((value) => !value)}>{showSolution ? <EyeOff size={13} /> : <Eye size={13} />}{showSolution ? t("hideSolution") : t("showSolution")}</button>
            {!readOnlyExerciseIds.has(selected.id) && <button type="button" className={`button ${done.includes(selected.id) ? "button-primary" : ""}`} aria-pressed={done.includes(selected.id)} onClick={() => toggleDone(selected.id)}><Check size={13} />{done.includes(selected.id) ? t("completed") : t("markComplete")}</button>}
          </div>
          {showHint && <p className="exercise-hint" role="note"><Lightbulb size={13} /> {selected.hint}</p>}
          {showSolution && <div className="exercise-solution">
            <div className="code-meta"><span>{t("onePossible")}</span><button type="button" className="button copy-button" onClick={() => void copySolution()}>{copied ? <Check size={12} /> : <Clipboard size={12} />}{copied ? t("copied") : t("copy")}</button></div>
            <pre className="code-block"><code>{selected.solution}</code></pre>
          </div>}
          {readOnlyExerciseIds.has(selected.id) && <SqlAnswerCheck exercise={selected} onPassedAction={() => toggleDone(selected.id)} />}
          <p className="exercise-footnote">Read-only tasks include a browser shape check, not live execution. For result-level verification, use the teaching console only with a disposable training database or compare your output in SSMS.</p>
        </article>}
      </div>
    </div>
  </section>;
}
