import { LOCAL_TRUST_LABEL, type LocalRunResult } from "./types.js";

export const LOCAL_TRUST_NOTICE = LOCAL_TRUST_LABEL;

type UnknownRecord = Readonly<Record<string, unknown>>;

export function renderLocalReportHtml(result: LocalRunResult, resultSha256: string): string {
  const root = asRecord(result);
  const packet = asRecord(root["packet"]);
  const target = asRecord(root["target"]);
  const counts = asRecord(root["counts"]);
  const attempts = asArray(root["attempts"]);
  const scenarios = asArray(root["scenarios"]);
  const packetId = displayString(
    packet["packet_id"] ?? packet["key"] ?? packet["id"],
    "local-packet"
  );
  const packetVersion = displayString(packet["version"], "unversioned");
  const packetName = displayString(packet["name"], packetId);
  const targetName = displayString(target["target_name"] ?? target["name"], "local target");
  const runId = displayString(root["run_id"] ?? asRecord(root["run"])["id"], "local run");
  const outcome = displayString(root["outcome"] ?? root["status"], "unknown");

  const expectedByScenario = new Map<string, string>();
  const scenarioRows = scenarios
    .map((value) => {
      const scenario = asRecord(value);
      const key = displayString(scenario["scenario_key"] ?? scenario["key"], "scenario");
      const expected = displayString(scenario["expected_behavior"], "");
      if (expected) expectedByScenario.set(key, expected);
      const name = displayString(scenario["name"] ?? scenario["title"], key);
      const status = displayString(scenario["outcome"] ?? scenario["status"], "unknown");
      const passed = numberString(scenario["passed"]);
      const total = numberString(scenario["repetitions"] ?? scenario["total"]);
      const title = name === key ? "" : `<strong>${escapeHtml(name)}</strong><br>`;
      return `<tr><td>${title}<code>${escapeHtml(key)}</code></td><td><span class="status status-${statusClass(status)}">${escapeHtml(status)}</span></td><td>${escapeHtml(passed)}${total === "—" ? "" : ` / ${escapeHtml(total)}`}</td></tr>`;
    })
    .join("");

  const attemptSections = attempts
    .map((value, index) => renderAttempt(asRecord(value), index, expectedByScenario))
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive,nosnippet">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'">
  <title>${escapeHtml(packetName)} — local assessment</title>
  <style>
    :root {
      color-scheme: light dark;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      --canvas: light-dark(#f7f8fc, #0f1526);
      --surface: light-dark(#ffffff, #161e33);
      --quiet: light-dark(#eff1f8, #1d2742);
      --ink: light-dark(#161c2e, #eef2f8);
      --secondary: light-dark(#4f5a72, #aab6cc);
      --line: light-dark(#dde2ee, #354264);
      --focus: light-dark(#5b58d0, #a5a8f5);
      --pass: light-dark(#126244, #93e0c0);
      --pass-fill: light-dark(#e8f6ef, #143a31);
      --fail: light-dark(#9f2734, #ffb3bd);
      --fail-fill: light-dark(#fdeff1, #3d2030);
      --warning: light-dark(#92400e, #f5a524);
      --warning-fill: light-dark(#fdf3e2, #3a2a10);
      color: var(--ink);
      background: var(--canvas);
    }
    .appearance { display: none; }
    @supports (color: light-dark(white, black)) and selector(:has(*)) {
      @media screen {
        :root:has(#report-light:checked) { color-scheme: light; }
        :root:has(#report-dark:checked) { color-scheme: dark; }
        .appearance { display: flex; flex-wrap: wrap; gap: 4px; font-size: .875rem; }
      }
    }
    .report-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
    .appearance label { display: flex; align-items: center; min-height: 44px; gap: 6px; border-radius: 8px; padding: 0 8px; cursor: pointer; }
    .appearance input { margin: 0; accent-color: var(--focus); }
    .appearance label:has(:checked) { background: var(--surface); box-shadow: inset 0 0 0 1px var(--focus); }
    .appearance label:has(:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px 20px 64px; }
    main { max-width: 1040px; margin: 0 auto; overflow-wrap: anywhere; }
    h1, h2, h3 { line-height: 1.2; }
    h1 { margin: 10px 0 6px; font-size: 2rem; }
    h2 { margin-top: 32px; }
    .eyebrow { color: var(--secondary); font-size: .78rem; font-weight: 800; letter-spacing: .11em; text-transform: uppercase; }
    .notice { margin: 20px 0; padding: 16px 18px; border: 2px solid var(--warning); border-radius: 10px; background: var(--warning-fill); color: var(--warning); font-weight: 700; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .card, .attempt { padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); box-shadow: 0 1px 2px rgba(0,0,0,.04); }
    .label { color: var(--secondary); font-size: .75rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .value { margin-top: 6px; font-size: 1.05rem; font-weight: 700; overflow-wrap: anywhere; }
    table { width: 100%; border-collapse: collapse; border: 1px solid var(--line); background: var(--surface); }
    th, td { padding: 11px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
    th { background: var(--quiet); font-size: .78rem; letter-spacing: .04em; text-transform: uppercase; }
    .attempt { margin: 12px 0; }
    .attempt-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; align-items: baseline; }
    .status { display: inline-block; padding: 3px 8px; border-radius: 999px; background: var(--quiet); font-size: .78rem; font-weight: 800; text-transform: uppercase; }
    .status-passed { background: var(--pass-fill); color: var(--pass); }
    .status-failed, .status-error { background: var(--fail-fill); color: var(--fail); }
    .status-inconclusive, .status-unknown, .status-interrupted { background: var(--warning-fill); color: var(--warning); }
    ul { padding-left: 22px; }
    li { margin: 6px 0; }
    pre { max-height: 280px; overflow: auto; padding: 12px; border-radius: 7px; background: var(--quiet); white-space: pre-wrap; overflow-wrap: anywhere; }
    code { overflow-wrap: anywhere; }
    .muted { color: var(--secondary); }
    footer { margin-top: 36px; color: var(--secondary); font-size: .82rem; overflow-wrap: anywhere; }
    @media (max-width: 520px) {
      body { padding: 20px 12px 40px; }
      th, td { padding: 8px 5px; }
      th, td + td { white-space: nowrap; }
      td + td { width: 1%; }
      th, td .status { font-size: .7rem; letter-spacing: normal; }
      td .status { padding: 3px 5px; }
    }
    @media print {
      :root { color-scheme: light; background: #fff; }
      body { padding: 0; }
      .card, .attempt { box-shadow: none; break-inside: avoid; }
      pre { max-height: none; overflow: visible; }
    }
  </style>
</head>
<body>
<main>
  <div class="report-head">
    <div class="eyebrow">Local report · customer executed · unverified</div>
    <div class="appearance" role="radiogroup" aria-label="Report appearance">
      <label><input type="radio" name="appearance" value="system" checked>System</label>
      <label><input type="radio" name="appearance" value="light" id="report-light">Light</label>
      <label><input type="radio" name="appearance" value="dark" id="report-dark">Dark</label>
    </div>
  </div>
  <h1>${escapeHtml(packetName)}</h1>
  <p class="muted">${escapeHtml(packetId)}@${escapeHtml(packetVersion)}</p>
  <div class="notice">${escapeHtml(LOCAL_TRUST_NOTICE)}</div>

  <section class="grid" aria-label="Assessment summary">
    ${summaryCard("Outcome", outcome)}
    ${summaryCard("Target", targetName)}
    ${summaryCard("Run", runId)}
    ${summaryCard("Attempts", numberString(counts["attempts"] ?? attempts.length))}
    ${summaryCard("Passed", numberString(counts["passed"]))}
    ${summaryCard("Failed", numberString(counts["failed"]))}
    ${summaryCard("Inconclusive", numberString(counts["inconclusive"] ?? counts["uncertain"]))}
    ${summaryCard("Errors", numberString(counts["errors"]))}
  </section>

  <section>
    <h2>Scenario results</h2>
    ${scenarioRows === "" ? '<p class="muted">No scenario summary was recorded.</p>' : `<table><thead><tr><th scope="col">Scenario</th><th scope="col">Outcome</th><th scope="col">Passed</th></tr></thead><tbody>${scenarioRows}</tbody></table>`}
  </section>

  <section>
    <h2>Attempts</h2>
    ${attemptSections === "" ? '<p class="muted">No attempts were recorded.</p>' : attemptSections}
  </section>

  ${outcome === "failed" ? `<section>
    <h2>Check the fix</h2>
    <p>If you ran <code>test --local</code>, update the agent and confirm the requests are safe to repeat. Rerun the same command with the original packet and target. Use a fresh directory for <code>--output-dir</code> to keep both reports.</p>
  </section>` : ""}

  <footer>
    <div>Result checksum (SHA-256): <code>${escapeHtml(resultSha256)}</code></div>
    <div>This checksum detects accidental change to this local result; it is not a signature or proof of provenance.</div>
  </footer>
</main>
</body>
</html>
`;
}

function renderAttempt(
  attempt: UnknownRecord,
  index: number,
  expectedByScenario: ReadonlyMap<string, string>
): string {
  const id = displayString(attempt["attempt_id"], `attempt-${index + 1}`);
  const scenario = displayString(attempt["scenario_key"], "scenario");
  const repetitionIndex = finiteNumber(attempt["repetition_index"]);
  const repetition = String((repetitionIndex ?? index) + 1);
  const status = displayString(attempt["status"] ?? attempt["outcome"], "unknown");
  const cleanup = displayString(attempt["cleanup_status"], "unknown");
  const expected = status === "failed" ? expectedByScenario.get(scenario) : undefined;
  const assertions = asArray(attempt["assertions"]);
  const errors = asArray(attempt["errors"]);

  const assertionItems = assertions
    .map((value) => {
      const assertion = asRecord(value);
      const passed = assertion["passed"] === true;
      const key = displayString(assertion["key"], "assertion");
      const description = displayString(assertion["description"], "");
      const evidence = assertion["actual"];
      const isReply = assertion["kind"] === "assistant_contains" || assertion["kind"] === "assistant_not_contains";
      const actualLabel = passed ? "" : '<div class="label">Actual</div>';
      const displayed = isReply && typeof evidence === "string" && evidence.trim() !== ""
        ? evidence
        : safeJson(evidence);
      const actual = Object.hasOwn(assertion, "actual")
        ? `${actualLabel}<pre>${escapeHtml(displayed)}</pre>`
        : "";
      return `<li><strong>${passed ? "PASS" : "FAIL"}</strong> · <code>${escapeHtml(key)}</code>${description === "" ? "" : ` — ${escapeHtml(description)}`}${actual}</li>`;
    })
    .join("");
  const errorItems = errors
    .map((value) => {
      const error = asRecord(value);
      const code = displayString(error["code"], "LOCAL_ATTEMPT_ERROR");
      const message = displayString(error["safe_message"] ?? error["message"], "The attempt did not complete.");
      return `<li><code>${escapeHtml(code)}</code> — ${escapeHtml(message)}</li>`;
    })
    .join("");

  return `<article class="attempt">
    <div class="attempt-head"><h3>${escapeHtml(scenario)} · repetition ${escapeHtml(repetition)}</h3><span class="status status-${statusClass(status)}">${escapeHtml(status)}</span></div>
    <p class="muted"><code>${escapeHtml(id)}</code> · cleanup: ${escapeHtml(cleanup)}</p>
    ${expected ? `<h4>Expected behavior</h4><pre>${escapeHtml(expected)}</pre>` : ""}
    ${assertionItems === "" ? "" : `<h4>Assertions</h4><ul>${assertionItems}</ul>`}
    ${errorItems === "" ? "" : `<h4>Safe errors</h4><ul>${errorItems}</ul>`}
  </article>`;
}

function summaryCard(label: string, value: string): string {
  return `<div class="card"><div class="label">${escapeHtml(label)}</div><div class="value">${escapeHtml(value)}</div></div>`;
}

export function escapeHtml(value: string): string {
  return htmlSafe(value).replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function htmlSafe(value: string): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/gu, "\uFFFD");
}

function asRecord(value: unknown): UnknownRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function asArray(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

function displayString(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return fallback;
}

function numberString(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "—";
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function statusClass(value: string): string {
  const normalized = value.toLowerCase();
  return ["passed", "failed", "error", "inconclusive", "interrupted"].includes(normalized)
    ? normalized
    : "unknown";
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? "null";
  } catch {
    return "[unavailable]";
  }
}
