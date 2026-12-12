import type { Router } from "vue-router";
import { networkTracker } from "@/api/apiClient";

const scheduleIdle =
  window.requestIdleCallback ||
  ((cb) => {
    const start = Date.now();
    return setTimeout(() => {
      cb({
        didTimeout: false,
        timeRemaining: () => Math.max(0, 50 - (Date.now() - start)),
      });
    }, 1);
  });

export function setupRoutePrefetcher(router: Router) {
  const getLazyRoutes = () => {
    const seen = new Set<unknown>();
    return router
      .getRoutes()
      .filter((route) => {
        const comp = route.components?.default;
        if (typeof comp !== "function" || seen.has(comp)) return false;
        seen.add(comp);
        return true;
      })
      .map((route) => ({
        name: String(route.name),
        load: route.components!.default as () => Promise<unknown>,
      }));
  };

  const queue = getLazyRoutes();
  let currentIndex = 0;
  let isPaused = false;
  let isFetching = false;
  let nextFrameId: number | null = null;

  const prefetchStep = () => {
    if (isPaused || isFetching || currentIndex >= queue.length) return;

    const currentRouteName = String(router.currentRoute.value.name);
    const item = queue[currentIndex]!;

    if (item.name === currentRouteName) {
      currentIndex++;
      prefetchStep();
      return;
    }

    isFetching = true;

    scheduleIdle((deadline) => {
      if (isPaused) {
        isFetching = false;
        return;
      }

      if (deadline.timeRemaining() > 0 && networkTracker.activeRequests === 0) {
        item.load().finally(() => {
          isFetching = false;
          currentIndex++;
          prefetchStep();
        });
      } else {
        isFetching = false;
        waitForIdleAndResume();
      }
    });
  };

  const waitForIdleAndResume = () => {
    if (isPaused) return;
    networkTracker.onIdle(() => {
      prefetchStep();
    });
  };

  const startPrefetch = () => {
    isPaused = false;
    waitForIdleAndResume();
  };

  const pausePrefetch = () => {
    isPaused = true;
    if (nextFrameId !== null) {
      cancelAnimationFrame(nextFrameId);
      nextFrameId = null;
    }
  };

  startPrefetch();

  router.beforeEach((_to, _from, next) => {
    pausePrefetch();
    next();
  });

  router.afterEach(() => {
    nextFrameId = requestAnimationFrame(() => {
      nextFrameId = requestAnimationFrame(() => {
        nextFrameId = null;
        startPrefetch();
      });
    });
  });
}
