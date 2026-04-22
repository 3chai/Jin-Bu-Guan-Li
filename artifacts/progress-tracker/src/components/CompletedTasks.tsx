import { useMemo, useState } from "react";
import { useListTasks, useListProjects, useListMembers, useListWorks } from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export function CompletedTasks() {
  const { data: tasks, isLoading } = useListTasks();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();

  const [selectedProject, setSelectedProject] = useState<string>("__all__");
  const [selectedMonth, setSelectedMonth] = useState<string>("__all__");
  const [groupBy, setGroupBy] = useState<"project" | "month">("month");

  const completedProjects = useMemo(
    () => (projects ?? []).filter((p) => p.status === "完了"),
    [projects]
  );

  const completedProjectNames = useMemo(
    () => new Set(completedProjects.map((p) => p.name)),
    [completedProjects]
  );

  const projectCompletedAt = useMemo(() => {
    const map: Record<string, string | null> = {};
    completedProjects.forEach((p) => {
      map[p.name] = p.completedAt ?? null;
    });
    return map;
  }, [completedProjects]);

  const completed = useMemo(() => {
    if (!tasks) return [];
    return tasks.filter((t) => completedProjectNames.has(t.projectName));
  }, [tasks, completedProjectNames]);

  const monthOf = (t: { projectName: string }) => {
    const ca = projectCompletedAt[t.projectName];
    if (!ca) return "未設定";
    const s = String(ca).replace(/\//g, "-");
    const m = s.match(/^(\d{4})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}` : "未設定";
  };

  const projectNames = useMemo(() => {
    const set = new Set(completed.map((t) => t.projectName));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ja"));
  }, [completed]);

  const monthOptions = useMemo(() => {
    const set = new Set(completed.map(monthOf));
    return Array.from(set).sort((a, b) => {
      if (a === "未設定") return 1;
      if (b === "未設定") return -1;
      return b.localeCompare(a);
    });
  }, [completed]);

  const grouped = useMemo(() => {
    const filtered = completed.filter((t) => {
      if (selectedProject !== "__all__" && t.projectName !== selectedProject) return false;
      if (selectedMonth !== "__all__" && monthOf(t) !== selectedMonth) return false;
      return true;
    });
    const map: Record<string, typeof completed> = {};
    filtered.forEach((t) => {
      const key = groupBy === "month" ? monthOf(t) : t.projectName;
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return map;
  }, [completed, selectedProject, selectedMonth, groupBy]);

  const formatMonthLabel = (key: string) => {
    if (key === "未設定") return "📭 完了日未設定";
    const [y, m] = key.split("-");
    return `📅 ${y}年${Number(m)}月`;
  };

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-pink-50" /></div>;
  }

  const projectKeys = Object.keys(grouped).sort((a, b) => a.localeCompare(b, "ja"));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-lg border shadow-sm">
        <Label className="text-pink-900 font-bold whitespace-nowrap">表示:</Label>
        <div className="flex bg-pink-50 rounded-lg p-1 gap-1">
          <button
            onClick={() => setGroupBy("month")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
              groupBy === "month" ? "bg-white text-pink-700 shadow-sm" : "text-pink-500 hover:text-pink-700"
            }`}
          >📅 月別</button>
          <button
            onClick={() => setGroupBy("project")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
              groupBy === "project" ? "bg-white text-pink-700 shadow-sm" : "text-pink-500 hover:text-pink-700"
            }`}
          >📦 案件別</button>
        </div>

        <Label htmlFor="project-select" className="text-pink-900 font-bold whitespace-nowrap ml-2">案件:</Label>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger id="project-select" className="w-[220px] border-pink-200 focus:ring-pink-500">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">すべて</SelectItem>
            {projectNames.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Label htmlFor="month-select" className="text-pink-900 font-bold whitespace-nowrap">月:</Label>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger id="month-select" className="w-[160px] border-pink-200 focus:ring-pink-500">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">すべて</SelectItem>
            {monthOptions.map((m) => (
              <SelectItem key={m} value={m}>{m === "未設定" ? "未設定" : `${m.split("-")[0]}年${Number(m.split("-")[1])}月`}</SelectItem>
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
          <p>該当する完了タスクはありません</p>
        </div>
      ) : (
        projectKeys.map((key) => (
          <div key={key} className="bg-white rounded-xl shadow-sm border border-pink-100 overflow-hidden">
            <div className="bg-gradient-to-r from-pink-50 to-white px-4 py-3 border-b flex justify-between items-center">
              <h3 className="font-bold text-pink-900 flex items-center gap-2">
                {groupBy === "month" ? formatMonthLabel(key) : <><span>📦</span>{key}</>}
              </h3>
              <span className="text-sm bg-white border border-pink-100 px-3 py-1 rounded-full text-pink-700 font-medium">
                計 {grouped[key].length} 件
              </span>
            </div>
            <div className="p-4">
              <TaskTable
                tasks={grouped[key]}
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
