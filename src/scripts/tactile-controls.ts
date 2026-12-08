import { animate } from "motion";

type Cleanup = () => void;
type SurfaceKind = "ceramic" | "machined" | "panel" | "ceramic-key" | "recess";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");

let pageCleanup: Cleanup | undefined;
let pageKey = "";
let adapterAvailable: Promise<boolean> | undefined;

const waitForIdle = () =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 180);
  });

const bindInteraction = (
  host: HTMLElement,
  signal: AbortSignal,
  states: { base: number; hover: number; press: number },
  apply: (value: number) => void,
): Cleanup => {
  let current = states.base;
  let hovering = false;
  let pressed = false;
  let controls: { stop: () => void } | undefined;

  const update = (value: number) => {
    current = value;
    apply(value);
  };

  const targetValue = () => {
    if (pressed) return states.press;
    if (hovering || host.matches(":focus-visible")) return states.hover;
    return states.base;
  };

  const settle = () => {
    const target = targetValue();
    controls?.stop();

    if (reducedMotion.matches || !finePointer.matches) {
      update(target);
      return;
    }

    controls = animate(current, target, {
      duration: 0.2,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: update,
      onComplete: () => {
        controls = undefined;
      },
    });
  };

  host.addEventListener(
    "pointerenter",
    () => {
      hovering = true;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "pointerleave",
    () => {
      hovering = false;
      pressed = false;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "pointerdown",
    () => {
      pressed = true;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "pointerup",
    () => {
      pressed = false;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "pointercancel",
    () => {
      pressed = false;
      hovering = false;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      pressed = true;
      settle();
    },
    { signal },
  );
  host.addEventListener(
    "keyup",
    (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      pressed = false;
      settle();
    },
    { signal },
  );
  host.addEventListener("focus", settle, { signal });
  host.addEventListener("blur", () => {
    pressed = false;
    settle();
  }, { signal });

  return () => controls?.stop();
};

const mountSurfaces = async (hosts: HTMLElement[], signal: AbortSignal): Promise<Cleanup> => {
  const [{ createEngine, createSurface }, { ceramic, machined }] = await Promise.all([
    import("@oyn/core"),
    import("@oyn/materials"),
  ]);

  if (signal.aborted) return () => undefined;

  const engine = createEngine();
  const cleanups: Cleanup[] = [];

  try {
    hosts.forEach((host) => {
      if (signal.aborted) return;
      const kind = host.dataset.oynSurface as SurfaceKind;

      if (kind === "panel") {
        const surface = createSurface(engine, {
          material: ceramic,
          props: {
            elevation: 2.5,
            maxElevation: 3.5,
            color: "#efebe3",
            colorScheme: "light",
            lighting: "soft",
            shadowStrength: 0.1,
            contactShadowStrength: 0.018,
          },
        });
        const unbind = surface.bind(host);
        if (!unbind) return;

        host.dataset.oynBound = "true";
        cleanups.push(() => {
          unbind();
          host.removeAttribute("data-oyn-bound");
        });
      }

      if (kind === "ceramic-key") {
        const surface = createSurface(engine, {
          material: ceramic,
          props: {
            elevation: 3.5,
            maxElevation: 4.5,
            color: "#e5dfd4",
            colorScheme: "light",
            lighting: "soft",
            shadowStrength: 0.11,
            contactShadowStrength: 0.018,
          },
        });
        const unbind = surface.bind(host);
        if (!unbind) return;

        host.dataset.oynBound = "true";
        cleanups.push(() => {
          unbind();
          host.removeAttribute("data-oyn-bound");
        });
      }

      if (kind === "recess") {
        const surface = createSurface(engine, {
          material: machined,
          props: {
            finish: "polymer",
            color: "#ebe6dc",
            relief: -0.016,
          },
        });
        const unbind = surface.bind(host);
        if (!unbind) return;

        host.dataset.oynBound = "true";
        cleanups.push(() => {
          unbind();
          host.removeAttribute("data-oyn-bound");
        });
      }

      if (kind === "ceramic") {
        const surface = createSurface(engine, {
          material: ceramic,
          props: {
            elevation: 7,
            maxElevation: 15,
            color: "#211f1b",
            colorScheme: "light",
            lighting: "soft",
            shadowStrength: 0.16,
            contactShadowStrength: 0.05,
          },
        });
        const unbind = surface.bind(host);
        if (!unbind) return;

        const removeInteraction = bindInteraction(
          host,
          signal,
          { base: 7, hover: 12, press: 2 },
          (elevation) => {
            surface.update({
              elevation,
              maxElevation: 15,
              color: "#211f1b",
              colorScheme: "light",
              lighting: "soft",
              shadowStrength: 0.16,
              contactShadowStrength: 0.05,
            });
          },
        );

        host.dataset.oynBound = "true";
        cleanups.push(() => {
          removeInteraction();
          unbind();
          host.removeAttribute("data-oyn-bound");
        });
      }

      if (kind === "machined") {
        const surface = createSurface(engine, {
          material: machined,
          props: {
            finish: "polymer",
            color: "#f3ede1",
            relief: 0.014,
          },
        });
        const unbind = surface.bind(host);
        if (!unbind) return;

        const removeInteraction = bindInteraction(
          host,
          signal,
          { base: 0.014, hover: 0.024, press: 0.006 },
          (relief) => {
            surface.update({
              finish: "polymer",
              color: "#f3ede1",
              relief,
            });
          },
        );

        host.dataset.oynBound = "true";
        cleanups.push(() => {
          removeInteraction();
          unbind();
          host.removeAttribute("data-oyn-bound");
        });
      }
    });

    if (signal.aborted || cleanups.length === 0) {
      engine.stop();
      return () => undefined;
    }

    engine.start();
  } catch (error) {
    cleanups.forEach((cleanup) => cleanup());
    engine.stop();
    throw error;
  }

  return () => {
    cleanups.forEach((cleanup) => cleanup());
    engine.stop();
  };
};

const setupForCurrentPage = () => {
  const nextKey = `${window.location.pathname}${window.location.search}`;
  if (nextKey === pageKey) return;
  pageKey = nextKey;

  pageCleanup?.();
  pageCleanup = undefined;

  if (reducedMotion.matches || !window.isSecureContext || !("gpu" in navigator)) return;

  const hosts = Array.from(document.querySelectorAll<HTMLElement>("[data-oyn-surface]"));
  if (!hosts.length) return;

  const controller = new AbortController();
  let runtimeCleanup: Cleanup | undefined;
  let disposed = false;

  pageCleanup = () => {
    disposed = true;
    controller.abort();
    runtimeCleanup?.();
    runtimeCleanup = undefined;
  };

  void (async () => {
    await waitForIdle();
    if (disposed || controller.signal.aborted) return;

    try {
      // Some browsers expose navigator.gpu even when no adapter is available.
      adapterAvailable ??= navigator.gpu.requestAdapter().then(Boolean, () => false);
      if (!(await adapterAvailable) || controller.signal.aborted) return;
      const cleanup = await mountSurfaces(hosts, controller.signal);
      if (disposed || controller.signal.aborted) cleanup();
      else runtimeCleanup = cleanup;
    } catch {
      // CSS remains the intentional fallback when WebGPU initialization is unavailable.
    }
  })();
};

document.addEventListener("astro:page-load", setupForCurrentPage);
document.addEventListener("astro:before-swap", () => {
  pageCleanup?.();
  pageCleanup = undefined;
  pageKey = "";
});

reducedMotion.addEventListener("change", () => {
  pageCleanup?.();
  pageCleanup = undefined;
  pageKey = "";
  setupForCurrentPage();
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", setupForCurrentPage, { once: true });
} else {
  setupForCurrentPage();
}
