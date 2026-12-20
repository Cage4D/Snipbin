import { CopyButton } from "@/components/ui/copy-button";

export function OneLinerCard({ command }: { command: string }) {
  return (
    <section className="paste-terminal" aria-labelledby="terminal-title">
      <h2 id="terminal-title" className="t-heading-20">Do this from your terminal next time</h2>
      <p className="sb-small">Works with any command. Secrets are removed on your machine, then the link is printed.</p>
      <div className="paste-terminal__command">
        <code>{command}</code>
        <CopyButton label="Copy" text={command} size="sm" />
      </div>
    </section>
  );
}
