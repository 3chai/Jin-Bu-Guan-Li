import { pgTable, serial, text, timestamp, index } from "drizzle-orm/pg-core";

export const tasksTable = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    projectName: text("project_name").notNull(),
    cutNo: text("cut_no").notNull(),
    assignee: text("assignee").notNull(),
    workContent: text("work_content").notNull(),
    status: text("status").notNull(),
    checker: text("checker"),
    upPlannedDate: text("up_planned_date"),
    deadlineDate: text("deadline_date"),
    completionDate: text("completion_date"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    projectIdx: index("tasks_project_idx").on(t.projectName),
    assigneeIdx: index("tasks_assignee_idx").on(t.assignee),
    statusIdx: index("tasks_status_idx").on(t.status),
  })
);

export const membersTable = pgTable("members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const worksTable = pgTable("works", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  category: text("category"),
  status: text("status").notNull().default("進行中"),
  completedAt: text("completed_at"),
});

export type Task = typeof tasksTable.$inferSelect;
export type InsertTask = typeof tasksTable.$inferInsert;
export type Member = typeof membersTable.$inferSelect;
export type Work = typeof worksTable.$inferSelect;
export type Project = typeof projectsTable.$inferSelect;
