import { useState, useMemo } from "react";
import { useListTasks, useListProjects, useListMembers, useListWorks } from "@workspace/api-client-react";
import { TaskTable } from "./TaskTable";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export function AssigneeTasks() {
  const { data: tasks, isLoading: tasksLoading } = useListTasks();
  const { data: projects } = useListProjects();
  const { data: members, isLoading: membersLoading } = useListMembers();
  const { data: works } = useListWorks();

  const [selectedMember, setSelectedMember] = useState<string>("");

  const filteredTasks = useMemo(() => {
    if (!tasks || !selectedMember) return [];
    return tasks.filter(
      t =>
        t.assignee === selectedMember &&
        t.status !== '完了' &&
        t.status !== '作業不要' &&
        t.status !== '提出済み'
    );
  }, [tasks, selectedMember]);

  // 初期値設定
  if (!selectedMember && members && members.length > 0) {
    setSelectedMember(members[0].name);
  }

  if (tasksLoading || membersLoading) {
    return <div className="space-y-4"><Skeleton className="h-64 w-full bg-pink-50" /></div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 bg-white p-4 rounded-lg border shadow-sm w-full md:w-fit">
        <Label htmlFor="member-select" className="text-pink-900 font-bold whitespace-nowrap">担当者を選択:</Label>
        <Select value={selectedMember} onValueChange={setSelectedMember}>
          <SelectTrigger id="member-select" className="w-[200px] border-pink-200 focus:ring-pink-500">
            <SelectValue placeholder="担当者を選択" />
          </SelectTrigger>
          <SelectContent>
            {members?.map(m => (
              <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedMember ? (
        <div className="bg-white rounded-xl shadow-sm border border-pink-100 overflow-hidden">
          <div className="bg-gradient-to-r from-pink-50 to-white px-4 py-3 border-b flex justify-between items-center">
            <h3 className="font-bold text-pink-900">
              {selectedMember} さんの担当タスク
            </h3>
            <span className="text-sm bg-white border border-pink-100 px-3 py-1 rounded-full text-pink-700 font-medium">
              計 {filteredTasks.length} 件
            </span>
          </div>
          <div className="p-4">
            <TaskTable 
              tasks={filteredTasks} 
              projects={projects}
              members={members}
              works={works}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
          <p>担当者を選択してください</p>
        </div>
      )}
    </div>
  );
}
