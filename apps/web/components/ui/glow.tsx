import type { ComponentProps } from "react";

/** The one atmospheric surface. Only the hero stage, the leak band and the close section use it. */
export function Glow({ bleed = false, className = "", ...props }: { bleed?: boolean } & ComponentProps<"div">) {
  return <div className={`sb-glow ${bleed ? "sb-glow--bleed" : ""} ${className}`.trim()} {...props} />;
}
