import { useState } from "react";
import { format, subMonths, addMonths } from "date-fns";
import { useGetMonthlySummary } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function MonthlySummary() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const monthStr = format(currentMonth, 'yyyy-MM');
  
  const { data: rows, isLoading, error } = useGetMonthlySummary({ month: monthStr });

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 bg-white p-3 rounded-lg border shadow-sm w-fit">
        <Button variant="outline" size="icon" onClick={prevMonth} className="h-8 w-8 text-pink-600 border-pink-200 hover:bg-pink-50 hover:text-pink-700">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-lg font-bold text-pink-900 min-w-[120px] text-center">
          {format(currentMonth, 'yyyy年MM月')}
        </span>
        <Button variant="outline" size="icon" onClick={nextMonth} className="h-8 w-8 text-pink-600 border-pink-200 hover:bg-pink-50 hover:text-pink-700">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="border rounded-md overflow-hidden bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                {Array(8).fill(0).map((_, i) => <TableHead key={i}><Skeleton className="h-4 w-full bg-pink-100" /></TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3].map(i => (
                <TableRow key={i}>
                  {Array(8).fill(0).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full bg-pink-50" /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : error ? (
        <div className="text-destructive p-4 bg-destructive/10 rounded-md">読み込みエラーが発生しました。</div>
      ) : !rows || rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-white/50 rounded-xl border border-dashed">
          <span className="text-4xl mb-3">📊</span>
          <p>この月の完了データはありません</p>
        </div>
      ) : (
        <div className="border rounded-md overflow-hidden bg-white shadow-sm">
          <Table>
            <TableHeader className="bg-pink-50/50">
              <TableRow>
                <TableHead className="text-pink-900 font-bold">担当者</TableHead>
                <TableHead className="text-right">LO完了</TableHead>
                <TableHead className="text-right">原画完了</TableHead>
                <TableHead className="text-right">2原完了</TableHead>
                <TableHead className="text-right">LO作監完了</TableHead>
                <TableHead className="text-right">原画作監完了</TableHead>
                <TableHead className="text-right font-bold text-pink-700">合計カット</TableHead>
                <TableHead className="text-right font-bold text-pink-700">合計タスク</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.assignee} className="hover:bg-pink-50/30">
                  <TableCell className="font-medium">{row.assignee}</TableCell>
                  <TableCell className="text-right">{row.loCount || '-'}</TableCell>
                  <TableCell className="text-right">{row.gengaCount || '-'}</TableCell>
                  <TableCell className="text-right">{row.niGenCount || '-'}</TableCell>
                  <TableCell className="text-right">{row.loSakkanCount || '-'}</TableCell>
                  <TableCell className="text-right">{row.gengaSakkanCount || '-'}</TableCell>
                  <TableCell className="text-right font-bold text-pink-700">{row.totalCuts}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{row.totalRows}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
