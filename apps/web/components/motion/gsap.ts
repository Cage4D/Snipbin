import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ease } from "@/lib/motion-tokens";

gsap.registerPlugin(useGSAP, CustomEase, ScrollTrigger, SplitText);

/** The design system writes curves as CSS. GSAP wants the four numbers. */
const fromCss = (name: string, curve: string) => CustomEase.create(name, curve.replace(/^cubic-bezier\(|\)$/g, ""));
export const revealEase = fromCss("snipbin-reveal", ease.reveal);
export const sweepEase = fromCss("snipbin-sweep", ease.sweep);

/** Everything that moves is set up under this query. People who ask for less motion get the finished page. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

export { gsap, ScrollTrigger, SplitText, useGSAP };
