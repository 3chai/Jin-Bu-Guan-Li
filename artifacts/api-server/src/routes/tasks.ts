import { Router, type IRouter } from "express";
import { db, tasksTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateTaskBody,
  UpdateTaskBody,
  BulkCreateTasksBody,
  UpdateTaskParams,
  DeleteTaskParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tasks", async (_req, res) => {
  const rows = await db.select().from(tasksTable).orderBy(tasksTable.id);
  res.json(rows);
});

router.post("/tasks", async (req, res) => {
  const body = CreateTaskBody.parse(req.body);
  const [row] = await db.insert(tasksTable).values(body).returning();
  res.json(row);
});

router.post("/tasks/bulk", async (req, res) => {
  const body = BulkCreateTasksBody.parse(req.body);
  const values = body.cutNos.map((cutNo) => ({
    projectName: body.projectName,
    cutNo,
    assignee: body.assignee,
    workContent: body.workContent,
    status: body.status,
    checker: body.checker ?? null,
    upPlannedDate: body.upPlannedDate ?? null,
    deadlineDate: body.deadlineDate ?? null,
    notes: body.notes ?? null,
  }));
  if (values.length === 0) {
    res.json({ created: 0 });
    return;
  }
  const inserted = await db.insert(tasksTable).values(values).returning();
  res.json({ created: inserted.length });
});

router.patch("/tasks/:id", async (req, res) => {
  const { id } = UpdateTaskParams.parse(req.params);
  const body = UpdateTaskBody.parse(req.body);
  const [row] = await db
    .update(tasksTable)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(tasksTable.id, id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(row);
});

router.delete("/tasks/:id", async (req, res) => {
  const { id } = DeleteTaskParams.parse(req.params);
  await db.delete(tasksTable).where(eq(tasksTable.id, id));
  res.json({ success: true });
});

export default router;
