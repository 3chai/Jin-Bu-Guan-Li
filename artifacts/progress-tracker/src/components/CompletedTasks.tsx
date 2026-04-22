import { useMemo, useState } from "react";
import { useListTasks, useListProjects, useListMembers, useListWorks } from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const COMPLETED_STATUSES = new Set(["完了", "提出済み", "作業不要"]);

export function CompletedTasks() {
  const { data: tasks, isLoading } = useListTasks();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();

  const [selectedProject, setSelectedProject] = useState<string>("__all__");

  const completed = useMemo(() => {
    if (!tasks) return [];
    return tasks.filter((t) => COMPLETED_STATUSES.has(t.status));
  }, [tasks]);

  const projectNames = useMemo(() => {
    const set = new Set(completed.map((t) => t.projectName));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ja"));
  }, [completed]);

  const grouped = useMemo(() => {
    const filtered = selectedProject === "__all__"
      ? completed
      : completed.filter((t) => t.projectName === selectedProject);
    const map: Record<string, typeof completed> = {};
    filtered.forEach((t) => {
      if (!map[t.projectName]) map[t.projectName] = [];
      map[t.projectName].push(t);
    });
    return map;
  }, [completed, selectedProject]);

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-pink-50" /></div>;
  }

  const projectKeys = Object.keys(grouped).sort((a, b) => a.localeCompare(b, "ja"));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-lg border shadow-sm">
        <Label htmlFor="project-select" className="text-pink-900 font-bold whitespace-nowrap">案件で絞り込み:</Label>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger id="project-select" className="w-[260px] border-pink-200 focus:ring-pink-500">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">すべての案件</SelectItem>
            {projectNames.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm bg-pink-50 border border-pink-100 px-3 py-1 rounded-full text-pink-700 font-medium ml-auto">
          完了タスク 計 {completed.length} 件
        </span>
      </div>

      {projectKeys.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
          <span className="text-4xl mb-3">🎉</span>
          <p>完了タスクはまだありません</p>
        </div>
      ) : (
        projectKeys.map((projectName) => (
          <div key={projectName} className="bg-white rounded-xl shadow-sm border border-pink-100 overflow-hidden">
            <div className="bg-gradient-to-r from-pink-50 to-white px-4 py-3 border-b flex justify-between items-center">
              <h3 className="font-bold text-pink-900 flex items-center gap-2">
                <span>📦</span>{projectName}
              </h3>
              <span className="text-sm bg-white border border-pink-100 px-3 py-1 rounded-full text-pink-700 font-medium">
                計 {grouped[projectName].length} 件
              </span>
            </div>
            <div className="p-4">
              <TaskTable
                tasks={grouped[projectName]}
                projects={projects}
                members={members}
                works={works}
              />
            </div>
          </div>
        ))
      )}
    </div>
  );
}
