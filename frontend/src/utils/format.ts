const NUM = new Intl.NumberFormat("ru-RU");
const TIME = new Intl.DateTimeFormat("ru-RU", {
  hour: "2-digit",
  minute: "2-digit",
});
const DAY = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
});

const DAY_MS = 86_400_000;

export function formatAmount(n: number): string {
  return NUM.format(n);
}

export function formatCompactNumber(count: number): string {
  if (count >= 1_000_000)
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (count >= 1_000)
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(count);
}

export function formatTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : TIME.format(d);
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const t = date.getTime();

  if (t >= startOfToday.getTime()) return TIME.format(date);
  if (t >= startOfToday.getTime() - DAY_MS) return "Вчера";
  return DAY.format(date);
}

/** Plain preview for lists: drops roleplay asterisks. */
export function plainPreview(text: string | null | undefined): string {
  return (text || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
}

export interface MessageSegment {
  type: "text" | "action" | "bold";
  text: string;
}

const SEGMENT_RE = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*)/g;

const segmentCache = new Map<string, MessageSegment[]>();
const SEGMENT_CACHE_MAX = 400;

export function parseMessageSegments(
  content: string,
  useCache = true,
): MessageSegment[] {
  if (!content) return [];
  if (useCache) {
    const cached = segmentCache.get(content);
    if (cached) return cached;
  }

  const result: MessageSegment[] = [];
  let lastIndex = 0;

  for (const match of content.matchAll(SEGMENT_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      result.push({ type: "text", text: content.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith("**")) {
      result.push({ type: "bold", text: token.slice(2, -2) });
    } else {
      result.push({ type: "action", text: token.slice(1, -1) });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < content.length) {
    result.push({ type: "text", text: content.slice(lastIndex) });
  }

  if (useCache) {
    if (segmentCache.size >= SEGMENT_CACHE_MAX) {
      const firstKey = segmentCache.keys().next().value;
      if (firstKey !== undefined) segmentCache.delete(firstKey);
    }
    segmentCache.set(content, result);
  }
  return result;
}
