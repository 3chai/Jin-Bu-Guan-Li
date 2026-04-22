import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import { 
  useListMembers, useCreateMember, useDeleteMember, getListMembersQueryKey,
  useListWorks, useCreateWork, useDeleteWork, getListWorksQueryKey,
  useListProjects, useCreateProject, useDeleteProject, getListProjectsQueryKey
} from "@workspace/api-client-react";

export function Settings() {
  const queryClient = useQueryClient();
  
  // Queries
  const { data: members, isLoading: membersLoading } = useListMembers();
  const { data: works, isLoading: worksLoading } = useListWorks();
  const { data: projects, isLoading: projectsLoading } = useListProjects();

  // Mutations
  const createMember = useCreateMember();
  const deleteMember = useDeleteMember();
  const createWork = useCreateWork();
  const deleteWork = useDeleteWork();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();

  // States
  const [newMemberName, setNewMemberName] = useState("");
  const [newWorkName, setNewWorkName] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectCat, setNewProjectCat] = useState<"メイン" | "サブ">("メイン");

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    try {
      await createMember.mutateAsync({ data: { name: newMemberName.trim() } });
      setNewMemberName("");
      toast.success("メンバーを追加しました");
      queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
    } catch (error) {
      toast.error("追加に失敗しました");
    }
  };

  const handleAddWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkName.trim()) return;
    try {
      await createWork.mutateAsync({ data: { name: newWorkName.trim() } });
      setNewWorkName("");
      toast.success("作業内容を追加しました");
      queryClient.invalidateQueries({ queryKey: getListWorksQueryKey() });
    } catch (error) {
      toast.error("追加に失敗しました");
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    try {
      await createProject.mutateAsync({ data: { name: newProjectName.trim(), category: newProjectCat } });
      setNewProjectName("");
      toast.success("案件を追加しました");
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    } catch (error) {
      toast.error("追加に失敗しました");
    }
  };

  const handleDelete = async (type: 'member' | 'work' | 'project', id: number) => {
    try {
      if (type === 'member') {
        await deleteMember.mutateAsync({ id });
        queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
      } else if (type === 'work') {
        await deleteWork.mutateAsync({ id });
        queryClient.invalidateQueries({ queryKey: getListWorksQueryKey() });
      } else if (type === 'project') {
        await deleteProject.mutateAsync({ id });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      }
      toast.success("削除しました");
    } catch (error) {
      toast.error("削除に失敗しました（使用中の可能性があります）");
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
      
      {/* メンバー設定 */}
      <Card className="border-pink-100 shadow-sm">
        <CardHeader className="bg-pink-50/30 border-b border-pink-50 pb-4">
          <CardTitle className="text-pink-900 text-lg flex items-center gap-2">
            <span>👤</span> メンバー設定
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <form onSubmit={handleAddMember} className="flex gap-2">
            <Input 
              placeholder="新規メンバー名" 
              value={newMemberName} 
              onChange={e => setNewMemberName(e.target.value)}
              className="border-pink-200 focus-visible:ring-pink-500"
            />
            <Button type="submit" size="icon" className="bg-pink-500 hover:bg-pink-600 text-white shrink-0" disabled={createMember.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </form>
          
          <div className="bg-white rounded-md border border-pink-100 overflow-hidden">
            <ul className="divide-y divide-pink-50 max-h-[400px] overflow-y-auto">
              {membersLoading ? (
                <li className="p-3 text-center text-muted-foreground text-sm">読み込み中...</li>
              ) : members?.length === 0 ? (
                <li className="p-3 text-center text-muted-foreground text-sm">データなし</li>
              ) : members?.map(m => (
                <li key={m.id} className="flex justify-between items-center p-3 hover:bg-pink-50/50">
                  <span className="font-medium text-sm">{m.name}</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete('member', m.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 作業設定 */}
      <Card className="border-pink-100 shadow-sm">
        <CardHeader className="bg-pink-50/30 border-b border-pink-50 pb-4">
          <CardTitle className="text-pink-900 text-lg flex items-center gap-2">
            <span>✏️</span> 作業内容設定
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <form onSubmit={handleAddWork} className="flex gap-2">
            <Input 
              placeholder="新規作業名" 
              value={newWorkName} 
              onChange={e => setNewWorkName(e.target.value)}
              className="border-pink-200 focus-visible:ring-pink-500"
            />
            <Button type="submit" size="icon" className="bg-pink-500 hover:bg-pink-600 text-white shrink-0" disabled={createWork.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </form>
          
          <div className="bg-white rounded-md border border-pink-100 overflow-hidden">
            <ul className="divide-y divide-pink-50 max-h-[400px] overflow-y-auto">
              {worksLoading ? (
                <li className="p-3 text-center text-muted-foreground text-sm">読み込み中...</li>
              ) : works?.length === 0 ? (
                <li className="p-3 text-center text-muted-foreground text-sm">データなし</li>
              ) : works?.map(w => (
                <li key={w.id} className="flex justify-between items-center p-3 hover:bg-pink-50/50">
                  <span className="font-medium text-sm">{w.name}</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete('work', w.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 案件設定 */}
      <Card className="border-pink-100 shadow-sm md:col-span-2 lg:col-span-1">
        <CardHeader className="bg-pink-50/30 border-b border-pink-50 pb-4">
          <CardTitle className="text-pink-900 text-lg flex items-center gap-2">
            <span>📁</span> 案件設定
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <form onSubmit={handleAddProject} className="flex gap-2">
            <Select value={newProjectCat} onValueChange={(v: "メイン"|"サブ") => setNewProjectCat(v)}>
              <SelectTrigger className="w-[100px] shrink-0 border-pink-200 focus:ring-pink-500">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="メイン">メイン</SelectItem>
                <SelectItem value="サブ">サブ</SelectItem>
              </SelectContent>
            </Select>
            <Input 
              placeholder="新規案件名" 
              value={newProjectName} 
              onChange={e => setNewProjectName(e.target.value)}
              className="border-pink-200 focus-visible:ring-pink-500"
            />
            <Button type="submit" size="icon" className="bg-pink-500 hover:bg-pink-600 text-white shrink-0" disabled={createProject.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </form>
          
          <div className="bg-white rounded-md border border-pink-100 overflow-hidden">
            <ul className="divide-y divide-pink-50 max-h-[400px] overflow-y-auto">
              {projectsLoading ? (
                <li className="p-3 text-center text-muted-foreground text-sm">読み込み中...</li>
              ) : projects?.length === 0 ? (
                <li className="p-3 text-center text-muted-foreground text-sm">データなし</li>
              ) : projects?.map(p => (
                <li key={p.id} className="flex justify-between items-center p-3 hover:bg-pink-50/50">
                  <div>
                    <span className="font-medium text-sm">{p.name}</span>
                    {p.category && <span className="ml-2 text-xs bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full">{p.category}</span>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete('project', p.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
