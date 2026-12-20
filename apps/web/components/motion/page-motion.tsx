"use client";

import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./gsap";
import { beforeAndAfter, cleanedLive, fillStatement } from "./moments";
import { revealFollowers, revealHeading } from "./reveal";

/** Moment 1 starts once the headline can be read. Waiting for its last letter to settle feels slow. */
const MOMENT_1_DELAY = 1.3;
const IN_VIEW = "top 80%";

/**
 * All the motion on a marketing page, from SITE.md §8. The page is complete without it: this finds
 * the marked elements (data-reveal, data-follow and the two moments) and animates them into place.
 */
export function PageMotion() {
  useGSAP(() => {
    const media = gsap.matchMedia();
    let isMounted = true;
    // Letters are measured, so the real font has to be there first.
    void document.fonts.ready.then(() => {
      if (isMounted) media.add(MOTION_OK, animatePage);
    });
    return () => {
      isMounted = false;
      media.revert();
    };
  });
  return null;
}

function animatePage() {
  const all = (selector: string, within: ParentNode = document) =>
    gsap.utils.toArray<HTMLElement>(within.querySelectorAll(`main ${selector}, ${selector}`));
  const one = (selector: string) => document.querySelector<HTMLElement>(`main ${selector}`);

  const title = one("[data-reveal=h1]");
  if (title) revealHeading(title);
  revealFollowers(all("[data-follow=hero]"));
  const stage = one("[data-stage]");
  if (stage) cleanedLive(stage).delay(MOMENT_1_DELAY);

  for (const heading of all("[data-reveal=h2]")) {
    const section = heading.closest("section")!;
    const followers = [...all("[data-follow='true']", section), ...all("[data-wall] > *", section)];
    // Hidden before it scrolls in, so it can't flash first.
    gsap.set([heading, ...followers], { visibility: "hidden" });
    ScrollTrigger.create({
      trigger: heading,
      start: IN_VIEW,
      once: true,
      onEnter: () => {
        revealHeading(heading);
        revealFollowers(followers);
      },
    });
  }

  const panels = one("[data-scrub] .sb-ba");
  if (panels) beforeAndAfter(panels);
  const statement = one("[data-statement]");
  if (statement) fillStatement(statement);
}
