import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OverviewSummary } from "@/components/OverviewSummary";
import { MonthlySummary } from "@/components/MonthlySummary";
import { AllAssignees } from "@/components/AllAssignees";
import { AssigneeTasks } from "@/components/AssigneeTasks";
import { CheckList } from "@/components/CheckList";
import { CompletedTasks } from "@/components/CompletedTasks";
import { ProjectDetail } from "@/components/ProjectDetail";
import { BulkCreate } from "@/components/BulkCreate";
import { Settings } from "@/components/Settings";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedProject, setSelectedProject] = useState<string | null>(null);

  const openProject = (name: string) => {
    setSelectedProject(name);
    setActiveTab("project");
  };
  const closeProject = () => {
    setSelectedProject(null);
    setActiveTab("overview");
  };

  const tabOptions = [
    { id: "overview", label: "全体作業状況", icon: "📊" },
    { id: "monthly", label: "月次集計", icon: "📅" },
    { id: "all_tasks", label: "全員の手持ち", icon: "👥" },
    { id: "my_tasks", label: "担当者別", icon: "👤" },
    { id: "checks", label: "チェック一覧", icon: "👀" },
    { id: "completed", label: "完了案件", icon: "🎉" },
    { id: "bulk", label: "まとめ登録", icon: "✨" },
    { id: "settings", label: "設定", icon: "⚙️" },
  ];

  return (
    <div className="min-h-screen flex flex-col max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-pink-100 shadow-sm px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-pink-500 flex items-center justify-center text-white shadow-md">
            🌸
          </div>
          <div>
            <h1 className="text-xl font-bold text-pink-900 leading-tight tracking-tight">
              アニメ進行管理ツール
            </h1>
            <p className="text-xs text-pink-500/80 font-medium">Anime Progress Tracker</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          
          <div className="overflow-x-auto pb-2 -mx-6 px-6 scrollbar-hide">
            <TabsList className="bg-white border border-pink-100 p-1 shadow-sm rounded-xl h-auto inline-flex min-w-max">
              {tabOptions.map((tab) => (
                <TabsTrigger 
                  key={tab.id} 
                  value={tab.id}
                  className="data-[state=active]:bg-pink-50 data-[state=active]:text-pink-700 data-[state=active]:shadow-sm rounded-lg px-4 py-2.5 text-sm font-medium transition-all"
                >
                  <span className="mr-2 text-lg leading-none">{tab.icon}</span>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="mt-6 bg-white/40 p-1 rounded-2xl min-h-[500px]">
            <TabsContent value="overview" className="mt-0 outline-none">
              <OverviewSummary onSelectProject={openProject} />
            </TabsContent>

            <TabsContent value="project" className="mt-0 outline-none">
              <ProjectDetail projectName={selectedProject} onBack={closeProject} />
            </TabsContent>
            
            <TabsContent value="monthly" className="mt-0 outline-none">
              <MonthlySummary />
            </TabsContent>
            
            <TabsContent value="all_tasks" className="mt-0 outline-none">
              <AllAssignees />
            </TabsContent>
            
            <TabsContent value="my_tasks" className="mt-0 outline-none">
              <AssigneeTasks />
            </TabsContent>
            
            <TabsContent value="checks" className="mt-0 outline-none">
              <CheckList />
            </TabsContent>

            <TabsContent value="completed" className="mt-0 outline-none">
              <CompletedTasks />
            </TabsContent>
            
            <TabsContent value="bulk" className="mt-0 outline-none">
              <BulkCreate />
            </TabsContent>
            
            <TabsContent value="settings" className="mt-0 outline-none">
              <Settings />
            </TabsContent>
          </div>
        </Tabs>
      </main>
    </div>
  );
}
