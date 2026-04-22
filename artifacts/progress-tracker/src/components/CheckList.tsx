import { useGetCheckList, useListProjects, useListMembers, useListWorks } from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";

export function CheckList() {
  const { data: tasks, isLoading, error } = useGetCheckList();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-blue-50" /></div>;
  }

  if (error) {
    return <div className="text-destructive p-4 bg-destructive/10 rounded-md">読み込みエラーが発生しました。</div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-white rounded-xl shadow-sm border border-blue-100 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-50 to-white px-4 py-3 border-b flex justify-between items-center">
          <h3 className="font-bold text-blue-900 flex items-center gap-2">
            <span>👀</span> チェック待ち一覧
          </h3>
          <span className="text-sm bg-white border border-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">
            計 {tasks?.length || 0} 件
          </span>
        </div>
        <div className="p-4">
          <TaskTable 
            tasks={tasks || []} 
            projects={projects}
            members={members}
            works={works}
          />
        </div>
      </div>
    </div>
  );
}
