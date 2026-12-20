import { gsap, revealEase, SplitText } from "./gsap";

const PULSE_GAP = 0.15;

/**
 * Moment 1, "cleaned live": in the hero, each secret is found on the left, then its marker takes its
 * place on the right, and the server's receipt comes back clean. Plays once and takes 2.3 seconds.
 */
export function cleanedLive(stage: HTMLElement): gsap.core.Timeline {
  const [before, after] = stage.querySelectorAll<HTMLElement>(".sb-log");
  const secrets = before!.querySelectorAll(".sb-secret");
  const chips = after!.querySelectorAll(".sb-chip");
  const found = before!.querySelector(".sb-pill");
  const badge = stage.querySelector(".home-stage__badge");
  const results = after!.querySelectorAll(".sb-pill");

  gsap.set([chips, results, found], { visibility: "visible" });
  return gsap
    .timeline({ defaults: { ease: revealEase } })
    .from(secrets, { ...unmarked(), duration: 0.35, stagger: PULSE_GAP }, 0)
    .fromTo(secrets, { scale: 1 }, { scale: 1.06, duration: 0.14, stagger: PULSE_GAP, repeat: 1, yoyo: true }, 0.1)
    .from(found, { opacity: 0, duration: 0.3 }, 0.45)
    .from(badge, { backgroundColor: "transparent", borderColor: token("--border"), color: token("--ink-4"), duration: 0.4 }, 0.65)
    .from(chips, { opacity: 0, x: -8, duration: 0.4, stagger: PULSE_GAP }, 0.95)
    .from(results, { opacity: 0, rotationX: -90, duration: 0.5, stagger: { each: 0.2, from: "end" } }, 1.6);
}

/** Moment 2, "before → after": scrolling finds each secret on the left and puts its marker on the right. */
export function beforeAndAfter(panels: HTMLElement): void {
  const secrets = panels.querySelectorAll("[data-before] .sb-secret");
  const chips = panels.querySelectorAll("[data-after] .sb-chip");
  const timeline = gsap.timeline({
    defaults: { ease: "none", duration: 1 },
    scrollTrigger: { trigger: panels, start: "top 72%", end: "bottom 62%", scrub: 0.4 },
  });
  secrets.forEach((secret, i) => {
    timeline.from(secret, unmarked(), i * 1.4).from(chips[i]!, { opacity: 0, x: -12 }, i * 1.4 + 0.7);
  });
  timeline.from(panels.querySelector("[data-before] .sb-pill"), { opacity: 0 }, 0.4);
  timeline.from(panels.querySelector("[data-after] .sb-pill"), { opacity: 0 }, timeline.duration() - 0.4);
}

/** The statement's words light up as it scrolls past. */
export function fillStatement(statement: HTMLElement): void {
  const { words } = SplitText.create(statement, { type: "words" });
  gsap.fromTo(
    words,
    { color: token("--ink-5") },
    {
      color: token("--ink"),
      ease: "none",
      stagger: 0.5,
      scrollTrigger: { trigger: statement.closest("section"), start: "top 65%", end: "center 55%", scrub: 0.3 },
    },
  );
}

/** GSAP can't blend `var(--…)` with a colour, so tokens are read as real values first. */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** How a secret looks before it has been found: ordinary log text. */
function unmarked() {
  return { color: token("--ansi-white"), backgroundColor: "transparent" };
}
