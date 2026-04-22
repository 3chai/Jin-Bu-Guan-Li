import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListTasks,
  useListProjects,
  useListMembers,
  useListWorks,
  useUpdateTask,
  getListTasksQueryKey,
  getGetOverviewSummaryQueryKey,
  getGetMemberSummaryQueryKey,
  getGetCheckListQueryKey,
  getGetMonthlySummaryQueryKey,
} from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";
import { getStatusColor, STATUS_OPTIONS } from "@/lib/utils-app";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ProjectDetailProps {
  projectName: string | null;
  onBack: () => void;
}

const ACTIVE = "active";
const COMPLETED = "completed";
const ALL = "all";

const COMPLETED_STATUSES = new Set(["完了", "提出済み", "作業不要"]);

export function ProjectDetail({ projectName, onBack }: ProjectDetailProps) {
  const { data: tasks, isLoading } = useListTasks();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<typeof ACTIVE | typeof COMPLETED | typeof ALL>(ACTIVE);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completing, setCompleting] = useState(false);

  const projectTasks = useMemo(() => {
    if (!tasks || !projectName) return [];
    return tasks.filter((t) => t.projectName === projectName);
  }, [tasks, projectName]);

  const filteredTasks = useMemo(() => {
    if (filter === ALL) return projectTasks;
    if (filter === COMPLETED) return projectTasks.filter((t) => COMPLETED_STATUSES.has(t.status));
    return projectTasks.filter((t) => !COMPLETED_STATUSES.has(t.status));
  }, [projectTasks, filter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    projectTasks.forEach((t) => {
      counts[t.status] = (counts[t.status] || 0) + 1;
    });
    return counts;
  }, [projectTasks]);

  if (!projectName) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
        <p>案件が選択されていません</p>
        <button onClick={onBack} className="mt-3 text-pink-600 hover:underline">全体作業状況に戻る</button>
      </div>
    );
  }

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-pink-50" /></div>;
  }

  const activeCount = projectTasks.filter((t) => !COMPLETED_STATUSES.has(t.status)).length;
  const completedCount = projectTasks.length - activeCount;

  const today = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  const handleCompleteAll = async () => {
    setCompleting(true);
    try {
      const targets = projectTasks.filter((t) => !COMPLETED_STATUSES.has(t.status));
      for (const t of targets) {
        await updateTask.mutateAsync({
          id: t.id,
          data: { status: "完了", completionDate: today },
        });
      }
      queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetOverviewSummaryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMemberSummaryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetCheckListQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMonthlySummaryQueryKey() });
      setConfirmOpen(false);
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-white rounded-xl border border-pink-100 shadow-sm p-4 flex flex-wrap items-center gap-3">
        <button
          onClick={onBack}
          className="text-pink-600 hover:text-pink-800 font-medium px-3 py-1.5 rounded-lg hover:bg-pink-50 transition"
        >← 全体作業状況</button>
        <h2 className="text-xl font-bold text-pink-900 flex items-center gap-2">
          <span>📦</span>{projectName}
        </h2>
        <span className="text-sm bg-pink-50 border border-pink-100 px-3 py-1 rounded-full text-pink-700 font-medium ml-auto">
          計 {projectTasks.length} カット
        </span>
        {activeCount > 0 && (
          <button
            onClick={() => setConfirmOpen(true)}
            disabled={completing}
            className="bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white font-medium px-4 py-2 rounded-lg shadow-sm transition disabled:opacity-50"
          >
            🎉 案件を完了
          </button>
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>案件をすべて完了にしますか？</AlertDialogTitle>
            <AlertDialogDescription>
              「{projectName}」の進行中タスク {activeCount} 件をすべて「完了」に変更し、完了日を本日（{today}）に設定します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={completing}>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleCompleteAll(); }}
              disabled={completing}
              className="bg-pink-600 hover:bg-pink-700"
            >
              {completing ? "処理中..." : "完了にする"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {Object.keys(statusCounts).length > 0 && (
        <div className="bg-white rounded-xl border border-pink-100 shadow-sm p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {STATUS_OPTIONS.map((status) => {
              const count = statusCounts[status] || 0;
              if (count === 0) return null;
              return (
                <div key={status} className={`flex justify-between items-center px-3 py-2 rounded-md text-sm border ${getStatusColor(status)}`}>
                  <span>{status}</span>
                  <span className="font-bold">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex bg-pink-50 rounded-lg p-1 gap-1 w-fit">
        {[
          { key: ACTIVE, label: `進行中 (${activeCount})` },
          { key: COMPLETED, label: `完了 (${completedCount})` },
          { key: ALL, label: `すべて (${projectTasks.length})` },
        ].map((opt) => (
          <button
            key={opt.key}
            onClick={() => setFilter(opt.key as typeof filter)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
              filter === opt.key ? "bg-white text-pink-700 shadow-sm" : "text-pink-500 hover:text-pink-700"
            }`}
          >{opt.label}</button>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-pink-100 overflow-hidden">
        <div className="p-4">
          <TaskTable
            tasks={filteredTasks}
            projects={projects}
            members={members}
            works={works}
          />
        </div>
      </div>
    </div>
  );
}
