import { format, isBefore, isAfter, addDays, startOfDay } from "date-fns";

export const STATUS_OPTIONS = [
  '素材待ち', '作業前', '作業中', 'チェック待ち', '2原対応', '作業不要', '提出済み', '完了'
] as const;

export const WORK_CONTENT_OPTIONS = [
  'LO', '原画', '2原', 'LO作監', '原画作監'
] as const;

export function getStatusColor(status: string) {
  switch (status) {
    case '素材待ち': return 'bg-[#ffe6e6] text-[#cc0000] border-[#ffcccc]'; // Light Red
    case '作業前': return 'bg-[#fff2cc] text-[#b38f00] border-[#ffe699]'; // Light Yellow
    case '作業中': return 'bg-[#ffff99] text-[#999900] border-[#ffff66]'; // Yellow
    case 'チェック待ち': return 'bg-[#c9daf8] text-[#1155cc] border-[#a4c2f4]'; // Light Blue
    case '2原対応': return 'bg-[#d9ead3] text-[#38761d] border-[#b6d7a8]'; // Light Green
    case '作業不要': return 'bg-[#fce5cd] text-[#b45f06] border-[#f9cb9c]'; // Light Orange
    case '提出済み': return 'bg-[#b6d7a8] text-[#274e13] border-[#93c47d]'; // Green
    case '完了': return 'bg-[#d3d3d3] text-[#666666] border-[#b7b7b7]'; // Gray
    default: return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}

export function getDeadlineColor(dateStr: string | null | undefined, status: string) {
  if (!dateStr || status === '完了' || status === '作業不要' || status === '提出済み') {
    return '';
  }

  const deadline = new Date(dateStr);
  const today = startOfDay(new Date());

  if (isBefore(deadline, today)) {
    return 'bg-[#f8d7da] text-[#721c24] font-bold'; // Overdue (Red)
  }
  if (isBefore(deadline, addDays(today, 2))) {
    return 'bg-[#fce5cd] text-[#b45f06] font-bold'; // Within 24h/tomorrow (Orange)
  }
  if (isBefore(deadline, addDays(today, 4))) {
    return 'bg-[#fff3cd] text-[#856404]'; // Within 3 days (Yellow)
  }

  return '';
}

export function parseCutNumbers(input: string): string[] {
  if (!input || !input.trim()) return [];
  
  const results = new Set<string>();
  
  // Split by commas or spaces
  const parts = input.split(/[, ]+/);
  
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    
    // Check for range (e.g. 1-10)
    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      
      if (!isNaN(start) && !isNaN(end) && start <= end && end - start < 1000) {
        for (let i = start; i <= end; i++) {
          results.add(i.toString());
        }
      } else {
        results.add(trimmed);
      }
    } else {
      results.add(trimmed);
    }
  }
  
  return Array.from(results).sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!isNaN(numA) && !isNaN(numB)) {
      return numA - numB;
    }
    return a.localeCompare(b);
  });
}
