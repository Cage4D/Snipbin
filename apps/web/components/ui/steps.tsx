import type { ReactNode } from "react";

export interface Step {
  title: string;
  body: ReactNode;
  art: ReactNode;
}

/** The only place the site uses numbers: this is a real sequence. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="sb-steps">
      {steps.map(({ title, body, art }, i) => (
        <li className="sb-step" key={title}>
          <div className="sb-step__art" aria-hidden="true">{art}</div>
          <span className="sb-step__num" aria-hidden="true">{i + 1}</span>
          <h3 className="sb-step__title t-heading-32">{title}</h3>
          <p className="sb-step__body t-body">{body}</p>
        </li>
      ))}
    </ol>
  );
}
