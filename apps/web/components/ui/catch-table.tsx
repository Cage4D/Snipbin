import type { ReactNode } from "react";

export interface CatchRow {
  secret: string;
  looksFor: string;
  shownAs: ReactNode;
}

export function CatchTable({ rows }: { rows: CatchRow[] }) {
  return (
    <table className="sb-catch">
      <thead>
        <tr><th scope="col">Secret</th><th scope="col">What it looks for</th><th scope="col">Shown in the log as</th></tr>
      </thead>
      <tbody>
        {rows.map(({ secret, looksFor, shownAs }) => (
          <tr key={secret}><td>{secret}</td><td>{looksFor}</td><td>{shownAs}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
