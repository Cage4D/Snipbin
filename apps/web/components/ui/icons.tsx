import type { ReactNode } from "react";

/** The custom thin-line set: 20px grid (16px for button icons), no fill, drawn for Snipbin. */
function Icon({ size = 20, stroke = 1.4, children }: { size?: 16 | 20; stroke?: number; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${size} ${size}`} fill="none" stroke="currentColor" strokeWidth={stroke} aria-hidden="true">
      {children}
    </svg>
  );
}

export const LinesIcon = () => <Icon><path d="M3 5h14M3 10h14M3 15h8" /></Icon>;
export const CardIcon = () => <Icon><rect x="3" y="3" width="14" height="14" rx="1" /><path d="M7 10h6" /></Icon>;
export const ClockIcon = () => <Icon><circle cx="10" cy="10" r="7" /><path d="M10 6v4l3 2" /></Icon>;
export const LockIcon = () => <Icon><path d="M4 9h12v8H4zM7 9V6a3 3 0 016 0v3" /></Icon>;
export const CrossIcon = () => <Icon><path d="M4 4l12 12M16 4L4 16" /></Icon>;
export const BoxIcon = () => <Icon><path d="M3 6h14v10H3zM6 3h8" /></Icon>;
export const PromptIcon = () => <Icon><path d="M4 15l4-4-4-4M10 15h6" /></Icon>;
export const StackIcon = () => (
  <Icon><rect x="3" y="4" width="14" height="5" rx="1" /><rect x="3" y="11" width="14" height="5" rx="1" /></Icon>
);

export const ChevronIcon = () => <Icon size={16} stroke={1.6}><path d="M6 3l5 5-5 5" /></Icon>;
export const CopyIcon = () => <Icon size={16}><rect x="5" y="5" width="8" height="8" rx="1" /><path d="M3 11V3h8" /></Icon>;
export const CheckIcon = () => <Icon size={16} stroke={1.8}><path d="M3 8.5l3 3 7-7" /></Icon>;

export function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <path d="M2 3h12.5l-5 8H2z" />
      <path d="M12.5 11H20v8H7.5z" />
    </svg>
  );
}
