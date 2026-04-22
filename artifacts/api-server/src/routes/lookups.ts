import { Router, type IRouter } from "express";
import { db, membersTable, worksTable, projectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateMemberBody,
  CreateWorkBody,
  CreateProjectBody,
  UpdateProjectBody,
  UpdateProjectParams,
  DeleteMemberParams,
  DeleteWorkParams,
  DeleteProjectParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/members", async (_req, res) => {
  const rows = await db.select().from(membersTable).orderBy(membersTable.id);
  res.json(rows);
});
router.post("/members", async (req, res) => {
  const body = CreateMemberBody.parse(req.body);
  const [row] = await db
    .insert(membersTable)
    .values(body)
    .onConflictDoUpdate({ target: membersTable.name, set: { name: body.name } })
    .returning();
  res.json(row);
});
router.delete("/members/:id", async (req, res) => {
  const { id } = DeleteMemberParams.parse(req.params);
  await db.delete(membersTable).where(eq(membersTable.id, id));
  res.json({ success: true });
});

router.get("/works", async (_req, res) => {
  const rows = await db.select().from(worksTable).orderBy(worksTable.id);
  res.json(rows);
});
router.post("/works", async (req, res) => {
  const body = CreateWorkBody.parse(req.body);
  const [row] = await db
    .insert(worksTable)
    .values(body)
    .onConflictDoUpdate({ target: worksTable.name, set: { name: body.name } })
    .returning();
  res.json(row);
});
router.delete("/works/:id", async (req, res) => {
  const { id } = DeleteWorkParams.parse(req.params);
  await db.delete(worksTable).where(eq(worksTable.id, id));
  res.json({ success: true });
});

router.get("/projects", async (_req, res) => {
  const rows = await db.select().from(projectsTable).orderBy(projectsTable.id);
  res.json(rows);
});
router.post("/projects", async (req, res) => {
  const body = CreateProjectBody.parse(req.body);
  const [row] = await db
    .insert(projectsTable)
    .values({ name: body.name, category: body.category ?? null })
    .onConflictDoUpdate({
      target: projectsTable.name,
      set: { name: body.name, category: body.category ?? null },
    })
    .returning();
  res.json(row);
});
router.patch("/projects/:id", async (req, res) => {
  const { id } = UpdateProjectParams.parse(req.params);
  const body = UpdateProjectBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.category !== undefined) updates.category = body.category;
  if (body.status !== undefined) updates.status = body.status;
  if (body.completedAt !== undefined) updates.completedAt = body.completedAt;
  const [row] = await db.update(projectsTable).set(updates).where(eq(projectsTable.id, id)).returning();
  if (!row) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  res.json(row);
});
router.delete("/projects/:id", async (req, res) => {
  const { id } = DeleteProjectParams.parse(req.params);
  await db.delete(projectsTable).where(eq(projectsTable.id, id));
  res.json({ success: true });
});

export default router;
