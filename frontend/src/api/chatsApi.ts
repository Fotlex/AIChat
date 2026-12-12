import apiClient from "./apiClient";
import { ENABLE_MISSING_ENDPOINT_STUBS, runWithStub } from "./stubs";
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

// TODO(backend): implement PATCH /api/v1/chats/<chatId>/messages/<msgId>/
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

// TODO(backend): implement DELETE /api/v1/chats/<chatId>/messages/<msgId>/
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

// TODO(backend): implement DELETE /api/v1/chats/<chatId>/
export const deleteChatApi = async (chatId: string): Promise<void> => {
  return runWithStub(
    async () => {
      await apiClient.delete(`/chats/${chatId}/`);
    },
    () => undefined,
  );
};

// TODO(backend): implement POST /api/v1/chats/<chatId>/messages/<msgId>/regenerate/ (SSE or JSON)
export async function regenerateMessageRequest(params: {
  chatId: string;
  messageId: number | string;
  token: string | null;
  refreshTokenFn: () => Promise<string | null>;
  signal: AbortSignal;
}): Promise<Response> {
  const doFetch = (t: string | null) =>
    fetch(
      `/api/v1/chats/${params.chatId}/messages/${params.messageId}/regenerate/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${t || ""}`,
        },
        signal: params.signal,
      },
    );

  let response = await doFetch(params.token);
  if (response.status === 401) {
    const refreshed = await params.refreshTokenFn();
    if (refreshed) {
      response = await doFetch(refreshed);
    }
  }

  if (
    ENABLE_MISSING_ENDPOINT_STUBS &&
    (response.status === 404 || response.status === 405)
  ) {
    const encoder = new TextEncoder();
    const fallbackText =
      "*слегка задумывается и подбирает новые слова* Попробуем с другой стороны — что ты об этом думаешь?";
    const stream = new ReadableStream({
      async start(controller) {
        for (const chunk of fallbackText.match(/.{1,12}/g) || [fallbackText]) {
          if (params.signal.aborted) break;
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "chunk", text: chunk })}\n\n`,
            ),
          );
          await new Promise((r) => setTimeout(r, 28));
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

  return response;
}
