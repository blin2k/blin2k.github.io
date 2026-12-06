import { animate, inView, scroll } from "motion";

const html = document.documentElement;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const header = document.querySelector<HTMLElement>("[data-header]");
const menuButton = document.querySelector<HTMLButtonElement>(".menu-toggle");
const nav = document.querySelector<HTMLElement>("#site-nav");
const progress = document.querySelector<HTMLElement>("[data-page-progress]");

const setReady = () => {
  window.requestAnimationFrame(() => html.classList.add("is-ready"));
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", setReady, { once: true });
} else {
  setReady();
}

const closeMenu = () => {
  if (!menuButton || !nav) return;
  menuButton.setAttribute("aria-expanded", "false");
  nav.classList.remove("is-open");
  document.body.classList.remove("nav-open");
};

menuButton?.addEventListener("click", () => {
  if (!nav) return;
  const nextOpen = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(nextOpen));
  nav.classList.toggle("is-open", nextOpen);
  document.body.classList.toggle("nav-open", nextOpen);
});

nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

document.addEventListener("click", (event) => {
  if (!nav || !menuButton) return;
  const target = event.target as Node;
  if (!nav.contains(target) && !menuButton.contains(target)) closeMenu();
});

let lastScrollY = window.scrollY;
let scrollTicking = false;

const updateScrollUI = () => {
  const y = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;

  if (progress) {
    progress.style.transform = `scaleX(${docHeight > 0 ? Math.min(y / docHeight, 1) : 0})`;
  }

  if (header) {
    header.classList.toggle("is-scrolled", y > 24);
    const movedDown = y > lastScrollY && y > 180;
    const menuOpen = menuButton?.getAttribute("aria-expanded") === "true";
    header.classList.toggle("is-hidden", movedDown && !menuOpen);
  }

  lastScrollY = y;
  scrollTicking = false;
};

window.addEventListener(
  "scroll",
  () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollUI);
  },
  { passive: true },
);

const sectionLinks = Array.from(nav?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? []);
const sections = sectionLinks
  .map((link) => document.querySelector<HTMLElement>(link.hash))
  .filter((section): section is HTMLElement => Boolean(section));

const syncActiveNavigation = () => {
  const probe = window.scrollY + window.innerHeight * 0.35;
  const activeSection = sections.find((section) => {
    const start = section.offsetTop;
    return probe >= start && probe < start + section.offsetHeight;
  });

  sectionLinks.forEach((link) => {
    if (activeSection && link.hash === `#${activeSection.id}`) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
};

window.addEventListener("scroll", syncActiveNavigation, { passive: true });
window.addEventListener("resize", syncActiveNavigation, { passive: true });

updateScrollUI();
syncActiveNavigation();

if (!prefersReducedMotion.matches) {
  document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((element) => {
    inView(
      element,
      () => {
        element.classList.add("is-visible");
      },
      { margin: "0px 0px -12% 0px" },
    );
  });

  document.querySelectorAll<HTMLElement>("[data-count]").forEach((counter) => {
    const target = Number(counter.dataset.count ?? 0);
    const decimalPlaces = String(target).split(".")[1]?.length ?? 0;

    inView(
      counter,
      () => {
        animate(0, target, {
          duration: 1.35,
          ease: [0.22, 1, 0.36, 1],
          onUpdate: (latest) => {
            counter.textContent = latest.toFixed(decimalPlaces);
          },
        });
      },
      { margin: "0px 0px -20% 0px" },
    );
  });

  const artifact = document.querySelector<HTMLElement>("[data-artifact]");
  const hero = document.querySelector<HTMLElement>(".hero");

  if (artifact && hero) {
    scroll(
      animate(artifact, { y: [0, 64], rotate: [0, -0.7] }, { ease: "linear" }),
      { target: hero, offset: ["start start", "end start"] },
    );
  }
} else {
  document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((element) => {
    element.classList.add("is-visible");
  });
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((counter) => {
    counter.textContent = String(counter.dataset.count ?? 0);
  });
}

if (window.matchMedia("(pointer: fine)").matches && !prefersReducedMotion.matches) {
  document.querySelectorAll<HTMLElement>(".magnetic").forEach((element) => {
    element.addEventListener("pointermove", (event) => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) * 0.1;
      const y = (event.clientY - rect.top - rect.height / 2) * 0.1;
      element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });

    element.addEventListener("pointerleave", () => {
      element.style.transform = "";
    });
  });

  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--pointer-x", `${x * 100}%`);
      card.style.setProperty("--pointer-y", `${y * 100}%`);
      card.style.setProperty("--tilt-x", `${(0.5 - y) * 1.1}deg`);
      card.style.setProperty("--tilt-y", `${(x - 0.5) * 1.3}deg`);
    });

    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    });
  });

  const hero = document.querySelector<HTMLElement>(".hero");
  hero?.addEventListener("pointermove", (event) => {
    const rect = hero.getBoundingClientRect();
    hero.style.setProperty("--hero-x", `${((event.clientX - rect.left) / rect.width) * 100}%`);
    hero.style.setProperty("--hero-y", `${((event.clientY - rect.top) / rect.height) * 100}%`);
  });
}

document.querySelector<HTMLButtonElement>("[data-copy-email]")?.addEventListener("click", async (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const label = button.querySelector<HTMLElement>("[data-copy-label]");
  const status = document.querySelector<HTMLElement>("[data-copy-status]");
  const email = button.dataset.copyEmail ?? "";

  try {
    await navigator.clipboard.writeText(email);
  } catch {
    if (status) status.textContent = `Copy unavailable. Email: ${email}`;
    return;
  }

  if (label) {
    const oldLabel = label.textContent;
    label.textContent = "Copied";
    if (status) status.textContent = `${email} copied to clipboard`;
    button.classList.add("is-copied");
    window.setTimeout(() => {
      label.textContent = oldLabel;
      if (status) status.textContent = "";
      button.classList.remove("is-copied");
    }, 1800);
  }
});
