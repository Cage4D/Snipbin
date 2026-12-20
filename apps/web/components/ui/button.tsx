import Link from "next/link";
import type { ComponentProps } from "react";

interface ButtonStyle {
  variant?: "primary" | "secondary" | "text";
  size?: "sm" | "md" | "lg";
}

export function buttonClass({ variant = "secondary", size = "md" }: ButtonStyle = {}, extra?: string): string {
  return ["sb-btn", `sb-btn--${variant}`, size !== "md" && `sb-btn--${size}`, extra].filter(Boolean).join(" ");
}

export function Button({ variant, size, className, ...props }: ButtonStyle & ComponentProps<"button">) {
  return <button type="button" className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ButtonStyle & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}
