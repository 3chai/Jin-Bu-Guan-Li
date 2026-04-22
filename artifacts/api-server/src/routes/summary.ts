import { Router, type IRouter } from "express";
import { db, tasksTable, projectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetMonthlySummaryQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/summary/overview", async (_req, res) => {
  const tasks = await db.select().from(tasksTable);
  const projects = await db.select().from(projectsTable);
  const projCategoryMap = new Map(projects.map((p) => [p.name, p.category]));

  const grouped = new Map<
    string,
    { projectName: string; category: string | null; statusCounts: Record<string, number>; total: number }
  >();
  for (const t of tasks) {
    const key = t.projectName;
    if (!grouped.has(key)) {
      grouped.set(key, {
        projectName: key,
        category: projCategoryMap.get(key) ?? null,
        statusCounts: {},
        total: 0,
      });
    }
    const g = grouped.get(key)!;
    g.statusCounts[t.status] = (g.statusCounts[t.status] ?? 0) + 1;
    g.total += 1;
  }
  res.json(
    Array.from(grouped.values()).sort((a, b) => a.projectName.localeCompare(b.projectName, "ja"))
  );
});

router.get("/summary/members", async (_req, res) => {
  const tasks = await db.select().from(tasksTable);
  const grouped = new Map<string, { name: string; statusCounts: Record<string, number>; total: number }>();
  for (const t of tasks) {
    if (!grouped.has(t.assignee)) {
      grouped.set(t.assignee, { name: t.assignee, statusCounts: {}, total: 0 });
    }
    const g = grouped.get(t.assignee)!;
    g.statusCounts[t.status] = (g.statusCounts[t.status] ?? 0) + 1;
    g.total += 1;
  }
  res.json(Array.from(grouped.values()).sort((a, b) => a.name.localeCompare(b.name, "ja")));
});

router.get("/summary/checklist", async (_req, res) => {
  const rows = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.status, "チェック待ち"));
  res.json(rows);
});

router.get("/summary/monthly", async (req, res) => {
  const { month } = GetMonthlySummaryQueryParams.parse(req.query);
  const now = new Date();
  let year: number;
  let monthNum: number;
  if (month && typeof month === "string" && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-");
    year = Number(y);
    monthNum = Number(m);
  } else {
    year = now.getFullYear();
    monthNum = now.getMonth() + 1;
  }
  const startStr = `${year}-${String(monthNum).padStart(2, "0")}-01`;
  const endMonth = monthNum === 12 ? 1 : monthNum + 1;
  const endYear = monthNum === 12 ? year + 1 : year;
  const endStr = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

  const tasks = await db.select().from(tasksTable);
  const validStatuses = new Set(["完了", "提出済み"]);
  const validWorks = ["LO", "原画", "2原", "LO作監", "原画作監"] as const;

  type Bucket = {
    LO: Set<string>;
    原画: Set<string>;
    "2原": Set<string>;
    LO作監: Set<string>;
    原画作監: Set<string>;
    totalRows: Set<string>;
    totalCuts: Set<string>;
  };
  const byPerson = new Map<string, Bucket>();

  for (const t of tasks) {
    if (!validStatuses.has(t.status)) continue;
    if (!t.completionDate) continue;
    // normalize date string to YYYY-MM-DD-ish; accept YYYY/MM/DD or YYYY-MM-DD
    const norm = String(t.completionDate).replace(/\//g, "-");
    if (norm < startStr || norm >= endStr) continue;

    if (!byPerson.has(t.assignee)) {
      byPerson.set(t.assignee, {
        LO: new Set(),
        原画: new Set(),
        "2原": new Set(),
        LO作監: new Set(),
        原画作監: new Set(),
        totalRows: new Set(),
        totalCuts: new Set(),
      });
    }
    const b = byPerson.get(t.assignee)!;
    const rowKey = `${t.projectName}__${t.cutNo}__${t.assignee}__${t.workContent}`;
    const cutKey = `${t.projectName}__${t.cutNo}__${t.assignee}`;
    if ((validWorks as readonly string[]).includes(t.workContent)) {
      (b as any)[t.workContent].add(rowKey);
    }
    b.totalRows.add(rowKey);
    b.totalCuts.add(cutKey);
  }

  const result = Array.from(byPerson.entries())
    .sort((a, b) => a[0].localeCompare(b[0], "ja"))
    .map(([assignee, b]) => ({
      assignee,
      loCount: b.LO.size,
      gengaCount: b.原画.size,
      niGenCount: b["2原"].size,
      loSakkanCount: b.LO作監.size,
      gengaSakkanCount: b.原画作監.size,
      totalRows: b.totalRows.size,
      totalCuts: b.totalCuts.size,
    }));
  res.json(result);
});

export default router;
