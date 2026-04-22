import { useMemo } from "react";
import { useListTasks, useListProjects, useListMembers, useListWorks } from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";

export function AllAssignees() {
  const { data: tasks, isLoading: tasksLoading } = useListTasks();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();

  const groupedTasks = useMemo(() => {
    if (!tasks) return {};
    
    // 完了・作業不要以外のタスクを抽出
    const activeTasks = tasks.filter(t => t.status !== '完了' && t.status !== '作業不要' && t.status !== '提出済み');
    
    const groups: Record<string, typeof activeTasks> = {};
    activeTasks.forEach(task => {
      const assignee = task.assignee || '未設定';
      if (!groups[assignee]) groups[assignee] = [];
      groups[assignee].push(task);
    });
    
    return groups;
  }, [tasks]);

  if (tasksLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-pink-50" /></div>;
  }

  const assignees = Object.keys(groupedTasks).sort();

  if (assignees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
        <span className="text-4xl mb-3">☕</span>
        <p>進行中のタスクはありません</p>
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      {assignees.map(assignee => (
        <div key={assignee} className="space-y-3">
          <div className="flex items-center gap-3 border-b border-pink-100 pb-2">
            <h2 className="text-xl font-bold text-pink-900 flex items-center gap-2">
              <span className="bg-pink-100 text-pink-800 rounded-full w-8 h-8 flex items-center justify-center text-sm shadow-sm">
                👤
              </span>
              {assignee}
            </h2>
            <span className="text-sm bg-white border px-2 py-1 rounded-full text-muted-foreground">
              {groupedTasks[assignee].length} タスク
            </span>
          </div>
          
          <TaskTable 
            tasks={groupedTasks[assignee]} 
            projects={projects}
            members={members}
            works={works}
          />
        </div>
      ))}
    </div>
  );
}
