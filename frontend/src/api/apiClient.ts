import axios from "axios";
import router from "@/router";
import { useAuthStore } from "@/store/auth";

export const networkTracker = {
  activeRequests: 0,
  idleListeners: [] as (() => void)[],

  register() {
    this.activeRequests++;
  },

  deregister() {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    if (this.activeRequests === 0) {
      const listeners = [...this.idleListeners];
      this.idleListeners = [];
      listeners.forEach((cb) => cb());
    }
  },

  onIdle(cb: () => void) {
    if (this.activeRequests === 0) {
      cb();
    } else {
      this.idleListeners.push(cb);
    }
  },
};

const apiClient = axios.create({
  baseURL: "/api/v1/",
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  networkTracker.register();
  const authStore = useAuthStore();
  if (authStore.accessToken) {
    config.headers["Authorization"] = `Bearer ${authStore.accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    networkTracker.deregister();
    return response;
  },
  async (error) => {
    networkTracker.deregister();

    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      const authStore = useAuthStore();
      const newAccess = await authStore.refreshAccessToken();

      if (newAccess) {
        originalRequest.headers["Authorization"] = `Bearer ${newAccess}`;
        return apiClient(originalRequest);
      }

      if (router.currentRoute.value.name !== "login") {
        router.push("/login");
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
