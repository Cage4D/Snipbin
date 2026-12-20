import { follow, reveal, sweepColors } from "@/lib/motion-tokens";
import { gsap, revealEase, SplitText, sweepEase } from "./gsap";

/** The heading "burns" in letter by letter: each one rises, sharpens and cools from cyan to its final colour. */
export function revealHeading(heading: HTMLElement): gsap.core.Timeline {
  const kernedAt = letterPositions(heading);
  const split = SplitText.create(heading, { type: "words,chars", charsClass: "motion-char" });
  const chars = split.chars as HTMLElement[];
  restoreKerning(chars, kernedAt);

  const finalColour = getComputedStyle(heading).color;
  const [from, middle] = heading.closest(".sb-paper") ? [sweepColors[0], "var(--paper-blue)"] : sweepColors;
  gsap.set(heading, { visibility: "visible" });
  gsap.set(chars, {
    color: "transparent",
    backgroundImage: `linear-gradient(${from}, ${middle} 33%, ${finalColour} 66%)`,
    backgroundSize: "100% 300%",
    backgroundPosition: "0% 0%",
  });

  const each = heading.dataset.reveal === "h1" ? reveal.staggerH1 : reveal.staggerH2;
  return gsap
    .timeline({ onComplete: () => split.revert() })
    .from(chars, { opacity: 0, duration: reveal.fade, ease: revealEase, stagger: each }, 0)
    .from(chars, { y: reveal.liftFrom, duration: reveal.lift, ease: revealEase, stagger: each }, 0)
    .from(chars, { filter: `blur(${reveal.blurFrom}px)`, duration: reveal.focus, ease: revealEase, stagger: each }, 0)
    .to(chars, { backgroundPosition: "0% 100%", duration: reveal.sweep, ease: sweepEase, stagger: each }, 0);
}

/** Supporting text and buttons come in just behind their heading. */
export function revealFollowers(followers: Element[]): gsap.core.Timeline {
  const timeline = gsap.timeline({ delay: follow.delay });
  if (followers.length === 0) return timeline;
  gsap.set(followers, { visibility: "visible" });
  return timeline
    .from(followers, { opacity: 0, duration: follow.fade, ease: revealEase, clearProps: "opacity" }, 0)
    .from(followers, { y: follow.liftFrom, duration: follow.lift, ease: revealEase, clearProps: "transform" }, 0);
}

/**
 * Splitting a word into letters loses kerning, which would make the heading twitch when it is put
 * back together. So: note where each letter sits first, then nudge the split letters to match.
 */
function letterPositions(heading: HTMLElement): number[] {
  const positions: number[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const { data } = walker.currentNode as Text;
    for (let i = 0; i < data.length; i++) {
      if (/\s/.test(data[i]!)) continue;
      range.setStart(walker.currentNode, i);
      range.setEnd(walker.currentNode, i + 1);
      positions.push(range.getBoundingClientRect().left);
    }
  }
  return positions;
}

function restoreKerning(chars: HTMLElement[], kernedAt: number[]): void {
  if (chars.length !== kernedAt.length) return;
  const splitAt = chars.map((char) => char.getBoundingClientRect().left);
  chars.forEach((char, i) => {
    if (i === 0 || char.parentElement !== chars[i - 1]!.parentElement) return;
    const drift = kernedAt[i]! - kernedAt[i - 1]! - (splitAt[i]! - splitAt[i - 1]!);
    char.style.marginLeft = `${drift}px`;
  });
}
