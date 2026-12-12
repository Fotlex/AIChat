import "@/assets/styles/global.css";

import { createApp } from "vue";
import App from "./App.vue";

import router from "./router";
import { setupRoutePrefetcher } from "./router/prefetcher";
import { createPinia } from "pinia";
import { usePreferencesStore } from "./store/preferences";

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
usePreferencesStore(pinia).applyToDocument();
app.use(router);

setupRoutePrefetcher(router);

app.mount("#app");
