import { createRouter, createWebHistory } from "vue-router";
import LoginView from "@/views/LoginView.vue";
import { useAuthStore } from "@/store/auth";
import { consumeStartRoute } from "@/composables/useTelegram";

declare module "vue-router" {
  interface RouteMeta {
    title?: string;
    /** shows header + dock */
    tab?: boolean;
    /** cached by <KeepAlive> */
    keepAlive?: boolean;
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginView,
    },
    {
      path: "/",
      name: "characters",
      component: () => import("@/views/CharactersView.vue"),
      meta: { title: "Лента", tab: true, keepAlive: true },
    },
    {
      path: "/chats",
      name: "chats",
      component: () => import("@/views/ChatsView.vue"),
      meta: { title: "Диалоги", tab: true, keepAlive: true },
    },
    {
      path: "/wallet",
      alias: "/store",
      name: "wallet",
      component: () => import("@/views/StoreView.vue"),
      meta: { title: "Кошелёк", tab: true },
    },
    {
      path: "/me",
      alias: "/settings",
      name: "me",
      component: () => import("@/views/SettingsView.vue"),
      meta: { title: "Профиль", tab: true },
    },
    {
      path: "/character/:id(\\d+)",
      name: "character-detail",
      component: () => import("@/views/CharacterDetailView.vue"),
    },
    {
      path: "/character/:id(\\d+)/edit",
      name: "character-edit",
      component: () => import("@/views/CharacterEditorView.vue"),
    },
    {
      path: "/create",
      name: "create",
      component: () => import("@/views/CharacterEditorView.vue"),
    },
    {
      path: "/profile/:id(\\d+)",
      name: "profile",
      component: () => import("@/views/ProfileView.vue"),
    },
    {
      path: "/chat/:id(\\d+)",
      name: "chat",
      component: () => import("@/views/ChatView.vue"),
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: "/",
    },
  ],
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  if (!authStore.isInitialized) {
    await authStore.initAuth();
  }

  if (to.name !== "login" && !authStore.isAuthenticated) {
    return {
      name: "login",
      query: to.fullPath !== "/" ? { redirect: to.fullPath } : undefined,
    };
  }
  if (to.name === "login" && authStore.isAuthenticated) {
    return consumeStartRoute() ?? { name: "characters" };
  }

  if (to.name === "characters") {
    const start = consumeStartRoute();
    if (start) return start;
  }
});

export default router;
