export function formatCompactNumber(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return "Вчера";

  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

export interface MessageSegment {
  type: "text" | "action" | "bold";
  text: string;
}

export function parseMessageSegments(content: string): MessageSegment[] {
  if (!content) return [];

  const result: MessageSegment[] = [];
  const regex = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*)/g;
  let lastIndex = 0;

  for (const match of content.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      result.push({ type: "text", text: content.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      result.push({ type: "bold", text: token.slice(2, -2) });
    } else {
      result.push({ type: "action", text: token.slice(1, -1) });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < content.length) {
    result.push({ type: "text", text: content.slice(lastIndex) });
  }

  return result;
}
