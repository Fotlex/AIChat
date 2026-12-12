import type { Router } from "vue-router";
import type { IconName } from "@/components/ui/icons";

export type DockItem =
  | {
      kind: "link";
      to: string;
      routeName: string;
      label: string;
      icon: IconName;
    }
  | { kind: "action"; to: string; label: string; icon: IconName };

export const DOCK_ITEMS: DockItem[] = [
  {
    kind: "link",
    to: "/",
    routeName: "characters",
    label: "Лента",
    icon: "compass",
  },
  {
    kind: "link",
    to: "/chats",
    routeName: "chats",
    label: "Диалоги",
    icon: "chats",
  },
  { kind: "action", to: "/create", label: "Создать", icon: "wand" },
  {
    kind: "link",
    to: "/wallet",
    routeName: "wallet",
    label: "Кошелёк",
    icon: "wallet",
  },
  { kind: "link", to: "/me", routeName: "me", label: "Я", icon: "user" },
];

export const TAB_RESELECT_EVENT = "aichat:tab-reselect";

export function goBack(router: Router, fallback = "/") {
  if (window.history.state?.back) router.back();
  else router.replace(fallback);
}
