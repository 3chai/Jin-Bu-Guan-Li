import { useState, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Task, UpdateTaskBody } from "@workspace/api-client-react/src/generated/api.schemas";
import { useUpdateTask, getListTasksQueryKey, getGetOverviewSummaryQueryKey, getGetMemberSummaryQueryKey, getGetCheckListQueryKey, getGetMonthlySummaryQueryKey } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { getStatusColor, getDeadlineColor, STATUS_OPTIONS, WORK_CONTENT_OPTIONS } from "@/lib/utils-app";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { useDeleteTask } from "@workspace/api-client-react";

interface TaskTableProps {
  tasks: Task[];
  projects?: { id: number; name: string }[];
  members?: { id: number; name: string }[];
  works?: { id: number; name: string }[];
  onTaskUpdated?: () => void;
}

export function TaskTable({ tasks, projects = [], members = [], works = [], onTaskUpdated }: TaskTableProps) {
  const queryClient = useQueryClient();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  
  const [transitionDialog, setTransitionDialog] = useState<{ isOpen: boolean; task: Task | null }>({ isOpen: false, task: null });
  const [deleteDialog, setDeleteDialog] = useState<{ isOpen: boolean; taskId: number | null }>({ isOpen: false, taskId: null });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetOverviewSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetMemberSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetCheckListQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetMonthlySummaryQueryKey() });
    if (onTaskUpdated) onTaskUpdated();
  };

  const handleUpdate = async (id: number, data: UpdateTaskBody, originalTask: Task) => {
    try {
      // Special logic for LO -> 原画 transition
      if (originalTask.workContent === "LO" && (data.status === "提出済み" || data.status === "完了")) {
        setTransitionDialog({ isOpen: true, task: { ...originalTask, status: data.status as string } });
        return;
      }

      await updateTask.mutateAsync({ id, data });
      toast.success("更新しました🌸");
      invalidateAll();
    } catch (e) {
      toast.error("更新に失敗しました...");
    }
  };

  const handleTransition = async () => {
    if (!transitionDialog.task) return;
    
    try {
      const { id } = transitionDialog.task;
      
      // Update to Genga and reset dates
      await updateTask.mutateAsync({ 
        id, 
        data: { 
          workContent: "原画", 
          status: "素材待ち",
          upPlannedDate: null,
          deadlineDate: null,
          completionDate: null
        } 
      });
      
      toast.success("原画の素材待ちに移行しました✨");
      setTransitionDialog({ isOpen: false, task: null });
      invalidateAll();
    } catch (e) {
      toast.error("移行に失敗しました...");
    }
  };

  const handleDelete = async () => {
    if (!deleteDialog.taskId) return;
    
    try {
      await deleteTask.mutateAsync({ id: deleteDialog.taskId });
      toast.success("削除しました🗑️");
      setDeleteDialog({ isOpen: false, taskId: null });
      invalidateAll();
    } catch (e) {
      toast.error("削除に失敗しました...");
    }
  };

  const updateFnRef = useRef(handleUpdate);
  updateFnRef.current = handleUpdate;

  const onFieldChange = useCallback((task: Task, field: keyof UpdateTaskBody, value: string | null) => {
    updateFnRef.current(task.id, { [field]: value }, task);
  }, []);

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
        <span className="text-4xl mb-3">🍃</span>
        <p>タスクがありません</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-md border bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-primary/5 hover:bg-primary/5">
            <TableRow>
              <TableHead className="w-[100px] whitespace-nowrap">案件</TableHead>
              <TableHead className="w-[80px]">Cut</TableHead>
              <TableHead className="w-[120px]">担当</TableHead>
              <TableHead className="w-[120px]">作業</TableHead>
              <TableHead className="w-[140px]">ステータス</TableHead>
              <TableHead className="w-[120px]">チェック</TableHead>
              <TableHead className="w-[130px]">UP予定</TableHead>
              <TableHead className="w-[130px]">締切</TableHead>
              <TableHead className="w-[130px]">完了日</TableHead>
              <TableHead>備考</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => (
              <TableRow key={task.id} className="hover:bg-primary/5 transition-colors">
                <TableCell className="font-medium">
                  {projects.length > 0 ? (
                    <Select value={task.projectName} onValueChange={(val) => onFieldChange(task, 'projectName', val)}>
                      <SelectTrigger className="h-8 border-transparent hover:border-input bg-transparent px-2 w-full truncate">
                        <SelectValue placeholder="選択" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map(p => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="px-2 truncate">{task.projectName}</div>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs">{task.cutNo}</TableCell>
                <TableCell>
                  {members.length > 0 ? (
                    <Select value={task.assignee} onValueChange={(val) => onFieldChange(task, 'assignee', val)}>
                      <SelectTrigger className="h-8 border-transparent hover:border-input bg-transparent px-2 w-full truncate">
                        <SelectValue placeholder="選択" />
                      </SelectTrigger>
                      <SelectContent>
                        {members.map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="px-2 truncate">{task.assignee}</div>
                  )}
                </TableCell>
                <TableCell>
                  <Select value={task.workContent} onValueChange={(val) => onFieldChange(task, 'workContent', val)}>
                    <SelectTrigger className="h-8 border-transparent hover:border-input bg-transparent px-2 w-full truncate">
                      <SelectValue placeholder="選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {works.length > 0 
                        ? works.map(w => <SelectItem key={w.id} value={w.name}>{w.name}</SelectItem>)
                        : WORK_CONTENT_OPTIONS.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)
                      }
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className={getStatusColor(task.status)}>
                  <Select value={task.status} onValueChange={(val) => onFieldChange(task, 'status', val)}>
                    <SelectTrigger className="h-8 border-transparent hover:border-input bg-transparent px-2 w-full truncate text-inherit">
                      <SelectValue placeholder="選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map(opt => (
                        <SelectItem key={opt} value={opt}>
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${getStatusColor(opt).split(' ')[0]}`} />
                            {opt}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input 
                    className="h-8 border-transparent hover:border-input bg-transparent px-2" 
                    defaultValue={task.checker || ""} 
                    onBlur={(e) => {
                      if (e.target.value !== (task.checker || "")) {
                        onFieldChange(task, 'checker', e.target.value || null);
                      }
                    }}
                  />
                </TableCell>
                <TableCell>
                  <Input 
                    type="date"
                    className="h-8 border-transparent hover:border-input bg-transparent px-2 text-xs" 
                    defaultValue={task.upPlannedDate ? format(parseISO(task.upPlannedDate), 'yyyy-MM-dd') : ""}
                    onBlur={(e) => {
                      const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                      if (val !== task.upPlannedDate) onFieldChange(task, 'upPlannedDate', val);
                    }}
                  />
                </TableCell>
                <TableCell className={getDeadlineColor(task.deadlineDate, task.status)}>
                  <Input 
                    type="date"
                    className="h-8 border-transparent hover:border-input bg-transparent px-2 text-xs text-inherit" 
                    defaultValue={task.deadlineDate ? format(parseISO(task.deadlineDate), 'yyyy-MM-dd') : ""}
                    onBlur={(e) => {
                      const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                      if (val !== task.deadlineDate) onFieldChange(task, 'deadlineDate', val);
                    }}
                  />
                </TableCell>
                <TableCell>
                  <Input 
                    type="date"
                    className="h-8 border-transparent hover:border-input bg-transparent px-2 text-xs" 
                    defaultValue={task.completionDate ? format(parseISO(task.completionDate), 'yyyy-MM-dd') : ""}
                    onBlur={(e) => {
                      const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                      if (val !== task.completionDate) onFieldChange(task, 'completionDate', val);
                    }}
                  />
                </TableCell>
                <TableCell>
                  <Input 
                    className="h-8 border-transparent hover:border-input bg-transparent px-2" 
                    defaultValue={task.notes || ""}
                    onBlur={(e) => {
                      if (e.target.value !== (task.notes || "")) onFieldChange(task, 'notes', e.target.value || null);
                    }}
                  />
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setDeleteDialog({ isOpen: true, taskId: task.id })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={transitionDialog.isOpen} onOpenChange={(open) => !open && setTransitionDialog({ isOpen: false, task: null })}>
        <AlertDialogContent className="border-pink-200">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-pink-600">LOから原画へ移行しますか？🌸</AlertDialogTitle>
            <AlertDialogDescription>
              「{transitionDialog.task?.projectName}」カット{transitionDialog.task?.cutNo}のLOが完了しました。<br/>
              作業を「原画」に変更し、ステータスを「素材待ち」にリセットします。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={handleTransition} className="bg-pink-500 hover:bg-pink-600 text-white">移行する</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteDialog.isOpen} onOpenChange={(open) => !open && setDeleteDialog({ isOpen: false, taskId: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>タスクを削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は取り消せません。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">削除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
