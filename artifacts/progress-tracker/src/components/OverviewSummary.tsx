import { useGetOverviewSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getStatusColor, STATUS_OPTIONS } from "@/lib/utils-app";

interface OverviewSummaryProps {
  onSelectProject?: (name: string) => void;
}

export function OverviewSummary({ onSelectProject }: OverviewSummaryProps = {}) {
  const { data: overviews, isLoading, error } = useGetOverviewSummary();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="border-pink-100 shadow-sm">
            <CardHeader className="pb-2">
              <Skeleton className="h-6 w-32 bg-pink-100" />
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Skeleton className="h-4 w-full bg-pink-50" />
                <Skeleton className="h-4 w-3/4 bg-pink-50" />
                <Skeleton className="h-4 w-full bg-pink-50" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) return <div className="text-destructive p-4 bg-destructive/10 rounded-md">読み込みエラーが発生しました。</div>;
  if (!overviews || overviews.length === 0) return <div className="text-center p-12 text-muted-foreground">プロジェクトがありません</div>;

  const COMPLETED_STATUSES = new Set(["完了", "提出済み", "作業不要"]);
  const activeOverviews = overviews.filter((o) => {
    const entries = Object.entries(o.statusCounts || {});
    if (entries.length === 0) return false;
    return entries.some(([status, count]) => count > 0 && !COMPLETED_STATUSES.has(status));
  });

  if (activeOverviews.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
        <span className="text-4xl mb-3">🎉</span>
        <p>進行中の案件はありません</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-in fade-in duration-500">
      {activeOverviews.map((overview) => (
        <Card key={overview.projectName} className="border-pink-100 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-pink-50 bg-pink-50/50">
            <CardTitle className="flex justify-between items-center text-lg text-pink-900">
              {onSelectProject ? (
                <button
                  onClick={() => onSelectProject(overview.projectName)}
                  className="truncate text-left hover:text-pink-600 hover:underline transition-colors cursor-pointer"
                  title={`${overview.projectName} の詳細を見る`}
                >
                  {overview.projectName}
                </button>
              ) : (
                <span className="truncate" title={overview.projectName}>{overview.projectName}</span>
              )}
              <span className="text-sm font-normal text-muted-foreground bg-white px-2 py-1 rounded-full border border-pink-100">
                計 {overview.total} カット
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((status) => {
                const count = overview.statusCounts[status] || 0;
                if (count === 0) return null;
                
                return (
                  <div key={status} className={`flex justify-between items-center px-3 py-2 rounded-md text-sm border ${getStatusColor(status)}`}>
                    <span>{status}</span>
                    <span className="font-bold">{count}</span>
                  </div>
                );
              })}
              {/* If no active status */}
              {overview.total === 0 && (
                <div className="col-span-2 text-center py-4 text-muted-foreground text-sm">
                  進行中のカットはありません
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
