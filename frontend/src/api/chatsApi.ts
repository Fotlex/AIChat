import apiClient from "./apiClient";
import { ENABLE_MISSING_ENDPOINT_STUBS, runWithStub } from "./stubs";
import { useAuthStore } from "@/store/auth";
import type { Chat, Message, PaginatedResponse } from "@/types";

export const getChats = async (
  cursor?: string | null,
): Promise<PaginatedResponse<Chat>> => {
  const params = cursor ? { cursor } : {};
  const response = await apiClient.get<PaginatedResponse<Chat>>("/chats/", {
    params,
  });
  return response.data;
};

export const getChatMessages = async (
  chatId: string,
  cursor?: string | null,
): Promise<PaginatedResponse<Message>> => {
  const params = cursor ? { cursor } : {};
  const response = await apiClient.get<PaginatedResponse<Message>>(
    `/chats/${chatId}/messages/`,
    { params },
  );
  return response.data;
};

export const editMessageApi = async (
  chatId: string,
  messageId: number | string,
  content: string,
): Promise<{ id: number | string; content: string }> => {
  return runWithStub(
    async () => {
      const response = await apiClient.patch(
        `/chats/${chatId}/messages/${messageId}/`,
        { content },
      );
      return response.data;
    },
    () => ({ id: messageId, content }),
  );
};

export const deleteMessageApi = async (
  chatId: string,
  messageId: number | string,
): Promise<void> => {
  return runWithStub(
    async () => {
      await apiClient.delete(`/chats/${chatId}/messages/${messageId}/`);
    },
    () => undefined,
  );
};

export const deleteChatApi = async (chatId: string): Promise<void> => {
  return runWithStub(
    async () => {
      await apiClient.delete(`/chats/${chatId}/`);
    },
    () => undefined,
  );
};

async function authedStream(
  url: string,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  const auth = useAuthStore();
  const doFetch = (token: string | null) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });

  let res = await doFetch(auth.accessToken);
  if (res.status === 401) {
    const refreshed = await auth.refreshAccessToken();
    if (refreshed) res = await doFetch(refreshed);
  }
  return res;
}

/**
 * SSE contract:
 *  init  { chat_id, user_msg: { id }, ai_msg_id }
 *  chunk { text }
 *  done  { ai_msg_id, balance }      ← balance: saves GET /users/me/ per message
 *  error { message, code }
 */
export function sendMessageStream(
  characterId: number,
  content: string,
  signal: AbortSignal,
): Promise<Response> {
  return authedStream(
    `/api/v1/chats/character/${characterId}/send/`,
    { content },
    signal,
  );
}

export async function regenerateMessageStream(
  chatId: string,
  messageId: number | string,
  signal: AbortSignal,
): Promise<Response> {
  const res = await authedStream(
    `/api/v1/chats/${chatId}/messages/${messageId}/regenerate/`,
    undefined,
    signal,
  );
  if (
    ENABLE_MISSING_ENDPOINT_STUBS &&
    (res.status === 404 || res.status === 405)
  ) {
    return stubStream(signal);
  }
  return res;
}

function stubStream(signal: AbortSignal): Response {
  const encoder = new TextEncoder();
  const text =
    "*на секунду отводит взгляд, подбирая слова* Хорошо, попробую иначе. Что тебе ближе — честность или красивая история?";
  const stream = new ReadableStream({
    async start(controller) {
      for (const chunk of text.match(/.{1,10}/gs) || [text]) {
        if (signal.aborted) break;
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "chunk", text: chunk })}\n\n`,
          ),
        );
        await new Promise((r) => setTimeout(r, 30));
      }
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`),
      );
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

export type SseEvent = { type?: string } & Record<string, unknown>;

/** Minimal SSE reader: handles \r\n, multi-line data, trailing block. */
export async function readSse(
  res: Response,
  onEvent: (ev: SseEvent) => void,
): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buf = "";

  const dispatch = (block: string) => {
    let data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("data:")) data += line.slice(5).trimStart();
    }
    if (!data || data === "[DONE]") return;
    let parsed: SseEvent;
    try {
      parsed = JSON.parse(data) as SseEvent;
    } catch {
      return;
    }
    onEvent(parsed);
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true }).replace(/\r/g, "");
    let sep = buf.indexOf("\n\n");
    while (sep !== -1) {
      dispatch(buf.slice(0, sep));
      buf = buf.slice(sep + 2);
      sep = buf.indexOf("\n\n");
    }
  }
  buf += decoder.decode();
  if (buf.trim()) dispatch(buf);
}
