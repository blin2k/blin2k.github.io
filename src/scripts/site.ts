const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktop = window.matchMedia("(min-width: 721px)");

let scrollSpy: IntersectionObserver | undefined;
let copyResetTimer: number | undefined;
let activeCopyButton: HTMLButtonElement | undefined;
let copyAttempt = 0;

const getMenuButton = () => document.querySelector<HTMLButtonElement>(".menu-toggle");
const getNavigation = () => document.querySelector<HTMLElement>("#site-nav");
const isMenuOpen = () => getMenuButton()?.getAttribute("aria-expanded") === "true";
const normalizePath = (path: string) => path.replace(/(?:\/index\.html)?\/$|\/index\.html$/, "") || "/";

function setMenu(open: boolean, restoreFocus = false) {
  const button = getMenuButton();
  button?.setAttribute("aria-expanded", String(open));
  getNavigation()?.classList.toggle("is-open", open);
  document.body.classList.toggle("nav-open", open);
  if (restoreFocus) button?.focus({ preventScroll: true });
}

function setupPage() {
  scrollSpy?.disconnect();
  document.querySelector("[data-light-toggle]")?.removeAttribute("hidden");

  const links = Array.from(getNavigation()?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
  const sections = new Map(
    links.map((link) => [new URL(link.href).hash.slice(1), link]),
  );

  function setCurrent(id: string, type = "location") {
    links.forEach((link) => link.removeAttribute("aria-current"));
    sections.get(id)?.setAttribute("aria-current", type);
  }

  if (normalizePath(location.pathname).startsWith("/work/")) {
    setCurrent("work", "page");
    return;
  }

  setCurrent(location.hash.slice(1));
  if (!("IntersectionObserver" in window)) return;

  const visible = new Set<Element>();
  scrollSpy = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    const active = [...visible].sort(
      (a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top,
    )[0];
    setCurrent(active?.id ?? "");
  }, { rootMargin: "-20% 0px -65% 0px" });

  for (const id of sections.keys()) {
    const section = document.getElementById(id);
    if (section) scrollSpy.observe(section);
  }
}

function resetCopyFeedback() {
  window.clearTimeout(copyResetTimer);
  const label = activeCopyButton?.querySelector("[data-copy-label]");
  if (label) label.textContent = "Copy email";
  activeCopyButton?.classList.remove("is-copied");
  activeCopyButton = undefined;
  const status = document.querySelector("[data-copy-status]");
  if (status) status.textContent = "";
}

function fallbackCopy(text: string) {
  const textarea = document.createElement("textarea");
  const focused = document.activeElement;
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.append(textarea);
  textarea.select();

  try {
    const legacyDocument: { execCommand?: (command: string) => boolean } = document;
    return legacyDocument.execCommand?.("copy") ?? false;
  } finally {
    textarea.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}

async function copyEmail(button: HTMLButtonElement) {
  const email = button.dataset.copyEmail;
  if (!email) return;
  const attempt = ++copyAttempt;
  let copied = false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(email);
      copied = true;
    }
  } catch {
    // Clipboard access can be denied even in a secure context.
  }

  if (!button.isConnected || attempt !== copyAttempt) return;
  if (!copied) {
    try {
      copied = fallbackCopy(email);
    } catch {
      // Leave a selectable email link and announce the failure.
    }
  }

  resetCopyFeedback();
  activeCopyButton = button;
  const label = button.querySelector("[data-copy-label]");
  const status = document.querySelector("[data-copy-status]");
  if (label) label.textContent = copied ? "Copied" : "Copy failed";
  if (status) status.textContent = copied ? "Email address copied." : `Copy failed. The email address is ${email}.`;
  button.classList.toggle("is-copied", copied);
  copyResetTimer = window.setTimeout(resetCopyFeedback, 2500);
}

function followLocalAnchor(event: MouseEvent, link: HTMLAnchorElement) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;

  const url = new URL(link.href);
  if (url.origin !== location.origin || normalizePath(url.pathname) !== normalizePath(location.pathname) || !url.hash) return;

  let target: HTMLElement | null;
  try {
    target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  } catch {
    return;
  }
  if (!target) return;

  event.preventDefault();
  if (location.hash !== url.hash) history.replaceState(history.state, "", url.hash);
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  if (target.closest(".menu-toggle")) {
    setMenu(!isMenuOpen());
    return;
  }

  const lightToggle = target.closest<HTMLButtonElement>("[data-light-toggle]");
  if (lightToggle) {
    const low = lightToggle.getAttribute("aria-pressed") === "false";
    lightToggle.setAttribute("aria-pressed", String(low));
    lightToggle.closest("[data-light-study]")?.setAttribute("data-light", low ? "low" : "normal");
  }

  const copyButton = target.closest<HTMLButtonElement>("[data-copy-email]");
  if (copyButton) void copyEmail(copyButton);

  const link = target.closest<HTMLAnchorElement>("a[href]");
  if (isMenuOpen() && (link || !getNavigation()?.contains(target))) setMenu(false);
  if (link) followLocalAnchor(event, link);
}, true);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isMenuOpen()) {
    event.preventDefault();
    setMenu(false, true);
  }
});

desktop.addEventListener("change", () => setMenu(false));
document.addEventListener("astro:before-swap", () => {
  setMenu(false);
  scrollSpy?.disconnect();
  copyAttempt++;
  resetCopyFeedback();
});
document.addEventListener("astro:after-swap", () => document.documentElement.classList.add("js"));
document.addEventListener("astro:page-load", setupPage);
