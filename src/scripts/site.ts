import { animate, scroll } from "motion";

type Cleanup = () => void;

const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");

let pageCleanups: Cleanup[] = [];
let pageKey = "";
let scrollFrame = 0;
let lastScrollY = window.scrollY;
let copyResetTimer: number | undefined;
let copiedButton: HTMLButtonElement | null = null;

const normalizePath = (path: string) => {
  const normalized = path.replace(/\/index\.html$/, "/");
  return normalized.length > 1 ? normalized.replace(/\/+$/, "") : normalized;
};

const currentPath = () => normalizePath(window.location.pathname);
const isHomePage = () => currentPath() === "/";

const getHeader = () => document.querySelector<HTMLElement>("[data-header]");
const getMenuButton = () => document.querySelector<HTMLButtonElement>(".menu-toggle");
const getNavigation = () => document.querySelector<HTMLElement>("#site-nav");

const isMenuOpen = () => getMenuButton()?.getAttribute("aria-expanded") === "true";

const closeNavigation = ({ restoreFocus = false } = {}) => {
  const menuButton = getMenuButton();
  const nav = getNavigation();
  const shouldRestoreFocus = restoreFocus && isMenuOpen();

  menuButton?.setAttribute("aria-expanded", "false");
  nav?.classList.remove("is-open");
  document.body.classList.remove("nav-open");

  if (shouldRestoreFocus) {
    menuButton?.focus({ preventScroll: true });
  }
};

const openNavigation = () => {
  const menuButton = getMenuButton();
  const nav = getNavigation();

  menuButton?.setAttribute("aria-expanded", "true");
  nav?.classList.add("is-open");
  document.body.classList.add("nav-open");
};

const toggleNavigation = () => {
  if (isMenuOpen()) {
    closeNavigation({ restoreFocus: true });
  } else {
    openNavigation();
  }
};

const updateScrollUI = () => {
  const y = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = document.querySelector<HTMLElement>("[data-page-progress]");
  const header = getHeader();

  if (progress) {
    progress.style.transform = `scaleX(${docHeight > 0 ? Math.min(y / docHeight, 1) : 0})`;
  }

  if (header) {
    header.classList.toggle("is-scrolled", y > 24);
    const movedDown = y > lastScrollY && y > 180;
    header.classList.toggle("is-hidden", movedDown && !isMenuOpen());
  }

  lastScrollY = y;
  scrollFrame = 0;
};

const scheduleScrollUI = () => {
  if (scrollFrame) return;
  scrollFrame = window.requestAnimationFrame(updateScrollUI);
};

const linkSectionId = (link: HTMLAnchorElement) => {
  const url = new URL(link.href, window.location.href);
  return normalizePath(url.pathname) === normalizePath(window.location.pathname)
    ? decodeURIComponent(url.hash.replace(/^#/, ""))
    : "";
};

const setCurrentSection = (links: HTMLAnchorElement[], sectionId: string, value = "location") => {
  links.forEach((link) => {
    const targetId = linkSectionId(link);
    if (targetId && targetId === sectionId) {
      link.setAttribute("aria-current", value);
    } else {
      link.removeAttribute("aria-current");
    }
  });
};

const setupScrollSpy = (): Cleanup => {
  const nav = getNavigation();
  if (!nav) return () => undefined;

  const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[href]"));
  const workLink = links.find((link) => new URL(link.href, window.location.href).hash === "#work");

  if (currentPath().startsWith("/work/")) {
    workLink?.setAttribute("aria-current", "page");
    return () => links.forEach((link) => link.removeAttribute("aria-current"));
  }

  if (!isHomePage()) {
    links.forEach((link) => link.removeAttribute("aria-current"));
    return () => undefined;
  }

  const sections = links
    .map((link) => {
      const id = decodeURIComponent(new URL(link.href, window.location.href).hash.slice(1));
      return id ? document.getElementById(id) : null;
    })
    .filter((section): section is HTMLElement => section instanceof HTMLElement);

  if (!sections.length || !("IntersectionObserver" in window)) return () => undefined;

  const visibleSections = new Set<HTMLElement>();
  const initialId = decodeURIComponent(window.location.hash.slice(1));
  if (initialId) setCurrentSection(links, initialId);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visibleSections.add(entry.target as HTMLElement);
        } else {
          visibleSections.delete(entry.target as HTMLElement);
        }
      });

      const activeSection = Array.from(visibleSections).sort(
        (a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top,
      )[0];

      if (activeSection) {
        setCurrentSection(links, activeSection.id);
      } else {
        links.forEach((link) => link.removeAttribute("aria-current"));
      }
    },
    { rootMargin: "-20% 0px -70% 0px", threshold: 0 },
  );

  sections.forEach((section) => observer.observe(section));
  return () => observer.disconnect();
};

const setupReveals = (): Cleanup => {
  const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (!elements.length) return () => undefined;

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    elements.forEach((element) => element.classList.add("is-visible"));
    return () => undefined;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
  );

  elements.forEach((element) => observer.observe(element));
  return () => observer.disconnect();
};

const setupCounters = (): Cleanup => {
  const counters = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
  if (!counters.length) return () => undefined;

  const setFinalValue = (counter: HTMLElement) => {
    counter.textContent = counter.dataset.finalValue ?? counter.textContent?.trim() ?? "";
  };

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    counters.forEach(setFinalValue);
    return () => undefined;
  }

  const animationControls = new Set<{ stop: () => void }>();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const counter = entry.target as HTMLElement;
        const finalText = counter.dataset.finalValue ?? counter.textContent?.trim() ?? "";
        const target = Number(counter.dataset.count ?? finalText.replace(/[^\d.-]/g, ""));
        const decimalPlaces = finalText.split(".")[1]?.length ?? 0;

        observer.unobserve(counter);

        if (!Number.isFinite(target)) {
          counter.textContent = finalText;
          return;
        }

        counter.textContent = (0).toFixed(decimalPlaces);

        const controls = animate(0, target, {
          duration: 0.3,
          ease: [0.22, 1, 0.36, 1],
          onUpdate: (latest) => {
            counter.textContent = latest.toFixed(decimalPlaces);
          },
          onComplete: () => {
            counter.textContent = finalText;
            animationControls.delete(controls);
          },
        });

        animationControls.add(controls);
      });
    },
    { rootMargin: "0px 0px -16% 0px", threshold: 0.3 },
  );

  counters.forEach((counter) => {
    counter.dataset.finalValue = counter.textContent?.trim() ?? "";
    observer.observe(counter);
  });

  return () => {
    observer.disconnect();
    animationControls.forEach((controls) => controls.stop());
    animationControls.clear();
    counters.forEach(setFinalValue);
  };
};

const setupHeroArtifact = (): Cleanup => {
  if (reducedMotion.matches) return () => undefined;

  const artifact = document.querySelector<HTMLElement>("[data-artifact]");
  const hero = document.querySelector<HTMLElement>(".hero");
  if (!artifact || !hero) return () => undefined;

  const cancelScroll = scroll(
    animate(
      artifact,
      { y: [0, 48], rotate: [0, -0.45] },
      { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
    ),
    { target: hero, offset: ["start start", "end start"] },
  );

  return typeof cancelScroll === "function" ? cancelScroll : () => undefined;
};

const setupPointerEffects = (): Cleanup => {
  if (reducedMotion.matches || !finePointer.matches) return () => undefined;

  const abortController = new AbortController();
  const { signal } = abortController;

  document.querySelectorAll<HTMLElement>(".magnetic").forEach((element) => {
    element.addEventListener(
      "pointermove",
      (event) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) * 0.045;
        const y = (event.clientY - rect.top - rect.height / 2) * 0.045;
        element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      },
      { signal },
    );

    element.addEventListener(
      "pointerleave",
      () => {
        element.style.transform = "";
      },
      { signal },
    );
  });

  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((card) => {
    card.addEventListener(
      "pointermove",
      (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        card.style.setProperty("--pointer-x", `${x * 100}%`);
        card.style.setProperty("--pointer-y", `${y * 100}%`);
        card.style.setProperty("--tilt-x", `${(0.5 - y) * 0.32}deg`);
        card.style.setProperty("--tilt-y", `${(x - 0.5) * 0.38}deg`);
      },
      { signal },
    );

    card.addEventListener(
      "pointerleave",
      () => {
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
      },
      { signal },
    );
  });

  const hero = document.querySelector<HTMLElement>(".hero");
  hero?.addEventListener(
    "pointermove",
    (event) => {
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty("--hero-x", `${((event.clientX - rect.left) / rect.width) * 100}%`);
      hero.style.setProperty("--hero-y", `${((event.clientY - rect.top) / rect.height) * 100}%`);
    },
    { signal },
  );

  return () => abortController.abort();
};

const resetCopyFeedback = () => {
  if (copyResetTimer) window.clearTimeout(copyResetTimer);
  copyResetTimer = undefined;

  if (!copiedButton) return;
  const label = copiedButton.querySelector<HTMLElement>("[data-copy-label]");
  if (label) label.textContent = "Copy email";
  copiedButton.classList.remove("is-copied");
  copiedButton = null;
};

const fallbackCopy = (text: string) => {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-1000px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  try {
    const legacyDocument = document as unknown as {
      execCommand?: (commandId: string, showUI?: boolean, value?: string) => boolean;
    };
    return legacyDocument.execCommand?.("copy") ?? false;
  } finally {
    textarea.remove();
  }
};

const copyEmail = async (button: HTMLButtonElement) => {
  const email = button.dataset.copyEmail?.trim();
  const label = button.querySelector<HTMLElement>("[data-copy-label]");
  const status = document.querySelector<HTMLElement>("[data-copy-status]");
  if (!email) return;

  let copied = false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(email);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    try {
      copied = fallbackCopy(email);
    } catch {
      copied = false;
    }
  }

  resetCopyFeedback();

  if (!copied) {
    if (status) status.textContent = `Copy failed. The email address is ${email}.`;
    if (label) label.textContent = "Copy failed";
    return;
  }

  copiedButton = button;
  button.classList.add("is-copied");
  if (label) label.textContent = "Copied";
  if (status) status.textContent = "Email address copied to clipboard.";
  button.focus({ preventScroll: true });

  copyResetTimer = window.setTimeout(() => {
    resetCopyFeedback();
    if (status) status.textContent = "";
  }, 2500);
};

const scrollToHash = (href: string) => {
  const url = new URL(href, window.location.href);
  const id = decodeURIComponent(url.hash.slice(1));
  const target = id ? document.getElementById(id) : null;
  if (!target) return false;

  window.history.replaceState(
    window.history.state,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
  target.scrollIntoView({
    behavior: reducedMotion.matches ? "auto" : "smooth",
    block: "start",
  });
  return true;
};

const handleDocumentClick = (event: MouseEvent) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const menuButton = target.closest<HTMLButtonElement>(".menu-toggle");
  if (menuButton) {
    event.preventDefault();
    toggleNavigation();
    return;
  }

  const copyButton = target.closest<HTMLButtonElement>("[data-copy-email]");
  if (copyButton) {
    event.preventDefault();
    void copyEmail(copyButton);
    return;
  }

  const nav = getNavigation();
  const clickedNavigation = Boolean(nav?.contains(target));

  if (isMenuOpen() && nav && !clickedNavigation && !menuButton) {
    closeNavigation();
  }

  const anchor = target.closest<HTMLAnchorElement>("a[href]");
  if (!anchor) return;

  const url = new URL(anchor.href, window.location.href);
  const samePageAnchor =
    url.origin === window.location.origin &&
    normalizePath(url.pathname) === currentPath() &&
    Boolean(url.hash);

  if (samePageAnchor) {
    event.preventDefault();
    scrollToHash(anchor.href);
  }

  if (clickedNavigation || isMenuOpen()) closeNavigation();
};

const handleDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key !== "Escape" || !isMenuOpen()) return;
  event.preventDefault();
  closeNavigation({ restoreFocus: true });
};

const setupPage = () => {
  pageCleanups.forEach((cleanup) => cleanup());
  pageCleanups = [];
  lastScrollY = window.scrollY;

  pageCleanups.push(
    setupReveals(),
    setupCounters(),
    setupHeroArtifact(),
    setupScrollSpy(),
    setupPointerEffects(),
  );

  scheduleScrollUI();
};

const setupForCurrentPage = () => {
  const nextKey = `${window.location.pathname}${window.location.search}`;
  if (nextKey === pageKey) return;
  pageKey = nextKey;
  setupPage();
};

const revealInitialUI = () => {
  if (reducedMotion.matches) {
    root.classList.add("is-ready");
    return;
  }

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => root.classList.add("is-ready"));
  });
};

window.addEventListener("scroll", scheduleScrollUI, { passive: true });
window.addEventListener("resize", () => {
  scheduleScrollUI();
  if (window.innerWidth > 720 && isMenuOpen()) closeNavigation();
});
document.addEventListener("click", handleDocumentClick, true);
document.addEventListener("keydown", handleDocumentKeydown);

document.addEventListener("astro:before-swap", () => {
  closeNavigation();
  resetCopyFeedback();
  pageCleanups.forEach((cleanup) => cleanup());
  pageCleanups = [];
  pageKey = "";
});

document.addEventListener("astro:page-load", setupForCurrentPage);
document.addEventListener("astro:after-swap", revealInitialUI);

reducedMotion.addEventListener("change", () => {
  pageKey = "";
  setupForCurrentPage();
  if (!reducedMotion.matches) revealInitialUI();
});

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => {
      setupForCurrentPage();
      revealInitialUI();
    },
    { once: true },
  );
} else {
  setupForCurrentPage();
  revealInitialUI();
}
