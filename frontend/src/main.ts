import "@/assets/styles/global.css";

import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { setupRoutePrefetcher } from "./router/prefetcher";
import { usePreferencesStore } from "./store/preferences";
import {
  bindTelegramBackButton,
  initTelegramShell,
} from "./composables/useTelegram";

initTelegramShell();

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
usePreferencesStore(pinia).applyToDocument();
app.use(router);

bindTelegramBackButton(router);
setupRoutePrefetcher(router);

app.mount("#app");
