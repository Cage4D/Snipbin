import type { ReactNode } from "react";

export interface Feature {
  icon: ReactNode;
  title: string;
  body: ReactNode;
}

export function FeatureRows({ features }: { features: Feature[] }) {
  return (
    <div className="sb-feats">
      {features.map(({ icon, title, body }) => (
        <div className="sb-feat" key={title}>
          {icon}
          <h3>{title}</h3>
          <p>{body}</p>
        </div>
      ))}
    </div>
  );
}
