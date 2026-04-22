import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useBulkCreateTasks, useListProjects, useListMembers, useListWorks, getListTasksQueryKey, getGetOverviewSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { parseCutNumbers, STATUS_OPTIONS, WORK_CONTENT_OPTIONS } from "@/lib/utils-app";

const formSchema = z.object({
  projectName: z.string().min(1, "案件名を選択してください"),
  assignee: z.string().min(1, "担当者を選択してください"),
  workContent: z.string().min(1, "作業内容を選択してください"),
  status: z.string().min(1, "ステータスを選択してください"),
  cutNosInput: z.string().min(1, "カットNoを入力してください"),
  checker: z.string().optional(),
  upPlannedDate: z.string().optional(),
  deadlineDate: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function BulkCreate() {
  const queryClient = useQueryClient();
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const { data: works } = useListWorks();
  
  const bulkCreate = useBulkCreateTasks();
  
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      projectName: "",
      assignee: "",
      workContent: "LO",
      status: "作業前",
      cutNosInput: "",
      checker: "",
      upPlannedDate: "",
      deadlineDate: "",
      notes: "",
    }
  });

  const onSubmit = async (data: FormValues) => {
    const cutNos = parseCutNumbers(data.cutNosInput);
    
    if (cutNos.length === 0) {
      form.setError("cutNosInput", { message: "有効なカットNoがありません" });
      return;
    }

    try {
      const result = await bulkCreate.mutateAsync({
        data: {
          projectName: data.projectName,
          assignee: data.assignee,
          workContent: data.workContent,
          status: data.status,
          cutNos,
          checker: data.checker || null,
          upPlannedDate: data.upPlannedDate ? new Date(data.upPlannedDate).toISOString() : null,
          deadlineDate: data.deadlineDate ? new Date(data.deadlineDate).toISOString() : null,
          notes: data.notes || null,
        }
      });
      
      toast.success(`${result.created}件のタスクを登録しました🌸`);
      form.reset({
        ...data,
        cutNosInput: "",
        notes: "",
      });
      
      queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetOverviewSummaryQueryKey() });
      
    } catch (e) {
      toast.error("登録に失敗しました...");
    }
  };

  return (
    <Card className="max-w-2xl mx-auto border-pink-100 shadow-sm animate-in fade-in duration-500">
      <CardHeader className="bg-pink-50/50 border-b border-pink-50 pb-4">
        <CardTitle className="text-xl text-pink-900 flex items-center gap-2">
          <span>✨</span> まとめ登録
        </CardTitle>
        <CardDescription>
          同じ担当者・作業内容のカットを複数同時に登録します。
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <FormField
                control={form.control}
                name="projectName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>案件名 *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="border-pink-200 focus:ring-pink-500">
                          <SelectValue placeholder="案件を選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects?.map(p => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="assignee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>担当者 *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="border-pink-200 focus:ring-pink-500">
                          <SelectValue placeholder="担当者を選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {members?.map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="workContent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>作業内容 *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="border-pink-200 focus:ring-pink-500">
                          <SelectValue placeholder="作業内容を選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {works?.length ? works.map(w => <SelectItem key={w.id} value={w.name}>{w.name}</SelectItem>) : WORK_CONTENT_OPTIONS.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ステータス *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="border-pink-200 focus:ring-pink-500">
                          <SelectValue placeholder="ステータスを選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {STATUS_OPTIONS.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="cutNosInput"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>カットNo *</FormLabel>
                    <FormControl>
                      <Input placeholder="例: 1-10 または 1 2 5" {...field} className="border-pink-200 focus-visible:ring-pink-500" />
                    </FormControl>
                    <FormDescription className="text-xs text-muted-foreground">
                      カンマ区切り、スペース区切り、またはハイフンで範囲指定（1-5）が可能です。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="checker"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>チェック</FormLabel>
                    <FormControl>
                      <Input {...field} className="border-pink-200 focus-visible:ring-pink-500" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="upPlannedDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>UP予定日</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} className="border-pink-200 focus-visible:ring-pink-500" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deadlineDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>締切日</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} className="border-pink-200 focus-visible:ring-pink-500" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>備考</FormLabel>
                    <FormControl>
                      <Input {...field} className="border-pink-200 focus-visible:ring-pink-500" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Button 
              type="submit" 
              className="w-full bg-pink-500 hover:bg-pink-600 text-white font-bold py-6 shadow-md hover:shadow-lg transition-all"
              disabled={bulkCreate.isPending}
            >
              {bulkCreate.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : "一括登録する 🌸"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
