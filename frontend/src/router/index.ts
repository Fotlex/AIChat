import { createRouter, createWebHistory } from "vue-router";
import LoginView from "@/views/LoginView.vue";
import { useAuthStore } from "@/store/auth";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginView,
      meta: { layout: "BlankLayout" },
    },
    {
      path: "/",
      name: "characters",
      component: () => import("@/views/CharactersView.vue"),
      meta: { layout: "DefaultLayout", title: "Витрина" },
    },
    {
      path: "/character/:id",
      name: "character-detail",
      component: () => import("@/views/CharacterDetailView.vue"),
      meta: { layout: "BlankLayout" },
    },
    {
      path: "/character/:id/edit",
      name: "character-edit",
      component: () => import("@/views/CharacterEditorView.vue"),
      meta: { layout: "BlankLayout" },
    },
    {
      path: "/create",
      name: "create",
      component: () => import("@/views/CharacterEditorView.vue"),
      meta: { layout: "BlankLayout" },
    },
    {
      path: "/chats",
      name: "chats",
      component: () => import("@/views/ChatsView.vue"),
      meta: { layout: "DefaultLayout", title: "Диалоги" },
    },
    {
      path: "/store",
      name: "store",
      component: () => import("@/views/StoreView.vue"),
      meta: { layout: "DefaultLayout", title: "Маркет" },
    },
    {
      path: "/profile/:id",
      name: "profile",
      component: () => import("@/views/ProfileView.vue"),
      meta: { layout: "BlankLayout" },
    },
    {
      path: "/settings",
      name: "settings",
      component: () => import("@/views/SettingsView.vue"),
      meta: { layout: "DefaultLayout", title: "Кабинет" },
    },
    {
      path: "/chat/:id",
      name: "chat",
      component: () => import("@/views/ChatView.vue"),
      meta: { layout: "BlankLayout" },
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
    return { name: "characters" };
  }
});

export default router;
