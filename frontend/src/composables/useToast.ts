import { ref } from "vue";

export interface Toast {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

const MAX_TOASTS = 3;
const TTL_MS = 2800;

const toasts = ref<Toast[]>([]);
let toastId = 0;

function showToast(
  message: string,
  type: "success" | "error" | "info" = "success",
) {
  if (toasts.value.some((t) => t.message === message && t.type === type)) {
    return;
  }
  const id = ++toastId;
  toasts.value.push({ id, message, type });
  if (toasts.value.length > MAX_TOASTS) toasts.value.shift();

  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, TTL_MS);
}

export function useToast() {
  return { toasts, showToast };
}
