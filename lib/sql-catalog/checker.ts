import type { SqlExercise } from "./exercises";

export type CheckResult = {
  ok: boolean;
  title: string;
  message: string;
  matched: string[];
  missing: string[];
};

const unsafeTokens = /\b(insert|update|delete|merge|create|alter|drop|truncate|exec(?:ute)?|grant|revoke|backup|restore)\b/i;

const rules: Record<string, string[]> = {
  "ex-01": ["select", "from dbo.employee", "where", "departmentid", "status", "order by", "lastname"],
  "ex-02": ["select top", "from dbo.employee", "order by", "salary", "desc"],
  "ex-03": ["select", "from dbo.employee", "where", "email", "like", "lastname", "and"],
  "ex-04": ["select", "count", "avg", "min", "max", "from dbo.employee"],
  "ex-05": ["select", "count", "from dbo.employee", "group by", "status", "order by"],
  "ex-06": ["select", "from dbo.employee", "hiredate", ">=", "<", "order by"],
  "ex-07": ["select", "from dbo.employee", "inner join dbo.department", "departmentid", "departmentname"],
  "ex-09": ["select", "inner join dbo.department", "where", "status", "group by", "having", "avg"],
  "ex-10": ["select", "from dbo.department", "left join dbo.employee", "is null"],
  "ex-11": ["select", "from dbo.employee", "avg(salary)", "where", ">"],
  "ex-12": ["select", "case", "group by", "count"],
  "ex-13": ["select", "datediff", "where", "status", "order by"],
  "ex-18": ["with", "row_number", "over", "partition by", "salary", "where"],
  "ex-19": ["select", "sum(salary)", "over", "running", "order by"],
  "ex-20": ["with", "recursive", "dateadd", "left join", "count", "maxrecursion"],
};

export const readOnlyExerciseIds = new Set(Object.keys(rules));

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

export function checkSqlAttempt(exercise: SqlExercise, answer: string): CheckResult {
  const normalized = normalize(answer);
  const expected = rules[exercise.id];
  if (!expected) {
    return { ok: false, title: "Manual review recommended", message: "This exercise includes a write, transaction, or optional schema. Use the hint and run it only in the configured disposable training database.", matched: [], missing: [] };
  }
  if (!normalized) {
    return { ok: false, title: "Add a query first", message: "Paste or write a read-only SELECT query, then run the quick shape check.", matched: [], missing: expected };
  }
  if (unsafeTokens.test(normalized)) {
    return { ok: false, title: "Read-only query required", message: "This exercise is checked without a database, so it only accepts a SELECT-shaped answer. Remove write, DDL, permission, backup, or restore statements.", matched: [], missing: ["SELECT-only query"] };
  }
  const matched = expected.filter((token) => normalized.includes(token));
  const missing = expected.filter((token) => !normalized.includes(token));
  const ok = missing.length === 0 && /\bselect\b/i.test(normalized);
  return ok
    ? { ok: true, title: "Good query shape", message: "The query contains the main clauses for this exercise and stays read-only. Compare the result with the expected description, then mark it complete.", matched, missing }
    : { ok: false, title: "Keep refining", message: `The quick check is missing ${missing.length} key part${missing.length === 1 ? "" : "s"}. This is a structural hint, not a live SQL Server result check.`, matched, missing };
}
