"use client";

import { useState } from "react";
import { Database, Eye, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/language-provider";

type DemoQuery = { id: string; title: string; description: string; sql: string; columns: string[]; rows: string[][] };

const demoQueries: DemoQuery[] = [
  { id: "active", title: "Active people", description: "A safe SELECT against the fictional employee dataset.", sql: "SELECT FirstName, LastName, JobTitle\nFROM dbo.Employee\nWHERE Status = N'Active'\nORDER BY LastName;", columns: ["FirstName", "LastName", "JobTitle"], rows: [["Maya", "Chen", "Platform Engineer"], ["Jonah", "Hart", "Product Designer"], ["Priya", "Nair", "Data Analyst"]] },
  { id: "teams", title: "Team headcount", description: "A read-only GROUP BY example with sample output.", sql: "SELECT Status, COUNT(*) AS Employees\nFROM dbo.Employee\nGROUP BY Status\nORDER BY Employees DESC;", columns: ["Status", "Employees"], rows: [["Active", "8"], ["On leave", "2"], ["Inactive", "1"]] },
  { id: "joins", title: "Employees and teams", description: "An INNER JOIN example using the tutorial schema.", sql: "SELECT e.FirstName, d.DepartmentName\nFROM dbo.Employee AS e\nINNER JOIN dbo.Department AS d\n  ON d.DepartmentID = e.DepartmentID;", columns: ["FirstName", "DepartmentName"], rows: [["Maya", "Engineering"], ["Jonah", "Design"], ["Priya", "Analytics"]] },
];

export function DemoQueryLab() {
  const { language, t } = useLanguage();
  const [selectedId, setSelectedId] = useState(demoQueries[0].id);
  const selected = demoQueries.find((query) => query.id === selectedId) ?? demoQueries[0];
  return <section className="panel demo-query-lab" aria-labelledby="demo-lab-title">
    <div className="panel-header"><div className="panel-title"><h2 id="demo-lab-title"><Eye size={16} /> {t("safeDemo")}</h2><span className="mini-label">{t("fictionalReadonly")}</span></div><span className="access-pill"><ShieldCheck size={12} /> {t("noDatabase")}</span></div>
    <p className="demo-lab-intro">{t("demoIntro")}</p>
    <div className="demo-lab-grid"><div className="demo-query-list" role="listbox" aria-label="Safe demo queries">
      {demoQueries.map((query) => <button type="button" key={query.id} className={`demo-query-option ${query.id === selected.id ? "active" : ""}`} onClick={() => setSelectedId(query.id)} aria-selected={query.id === selected.id}><Database size={14} /><span><strong>{query.title}</strong><small>{query.description}</small></span></button>)}
    </div><div className="demo-query-detail"><div className="code-meta"><span>{t("fictionalTsql")}</span><span>{t("selectOnly")}</span></div><pre className="code-block"><code>{selected.sql}</code></pre><div className="demo-result-heading">{t("sampleResult")}</div><div className="teaching-result-scroll"><table className="teaching-result-table"><thead><tr>{selected.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{selected.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((value, valueIndex) => <td key={valueIndex}>{value}</td>)}</tr>)}</tbody></table></div></div></div>
  </section>;
}
