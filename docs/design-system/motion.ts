// Snipbin motion tokens (from SITE.md §8 and README "Motion"). Import into GSAP code; never hard-code these.
export const ease = { reveal: "cubic-bezier(.16,1,.3,1)", sweep: "cubic-bezier(.3,.1,.25,1)", control: "ease-out" } as const;
export const reveal = { fade: 0.7, lift: 1.1, liftFrom: "0.32em", focus: 0.9, blurFrom: 6, sweep: 1.7, staggerH1: 0.018, staggerH2: 0.024 } as const;
export const follow = { delay: 0.26, fade: 0.8, lift: 1.0, liftFrom: 14 } as const;
export const control = { max: 0.2 } as const;      // hover, press, focus
export const copiedHold = 2.0;                       // inline "Copied" confirmation
export const sweepColors = ["#00e0ff", "#5cb8ff", "#ffffff"] as const; // cyan -> blue-text -> ink
export const moment1MaxDuration = 2.4;
