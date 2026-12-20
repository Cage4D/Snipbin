import type { PasteView } from "@snipbin/shared";
import { formatRemovals, pluralize } from "@snipbin/shared";
import { CopyButton } from "./copy-button";
import { Pill } from "./pill";

/** What the server says it received. The proof behind the product's promise, shown on every paste. */
export function Receipt({ receipt, lineCount }: { receipt: PasteView["receipt"]; lineCount?: number }) {
  const { receivedBytes, sha256, serverScanFindings, rulesetVersion, redactedOn, clientVersion, reportedRedactions } = receipt;
  const result = pluralize(serverScanFindings, "secret");
  return (
    <section className="sb-receipt" aria-labelledby="receipt-title">
      <div className="sb-receipt__head">
        <h2 id="receipt-title">What our server received</h2>
        <Pill tone="clean">✓ {result} found</Pill>
      </div>
      <dl>
        <dt>Removed in</dt>
        <dd>{redactedOn}{clientVersion && clientVersion !== "web" ? `, with ${clientVersion}` : ""}</dd>
        <dt>Received</dt>
        <dd>{pluralize(receivedBytes, "byte")}{lineCount !== undefined && `, ${pluralize(lineCount, "line")}`}</dd>
        <dt>SHA-256</dt>
        <dd className="app-hash">
          <span>{sha256}</span>
          <CopyButton text={sha256} label="Copy SHA-256" size="sm" />
        </dd>
        <dt>Server re-check</dt>
        <dd>{result} found with rules v{rulesetVersion}</dd>
        <dt>Removed before upload</dt>
        <dd>{reportedRedactions.length > 0 ? formatRemovals(reportedRedactions) : "Nothing"}</dd>
      </dl>
      <p className="sb-receipt__foot">
        Snipbin re-checks every upload with the same rules and refuses to save anything that still looks like a secret.
      </p>
    </section>
  );
}
