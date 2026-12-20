// Records docs/demo.gif: a real shell in a real terminal (xterm.js), running the published command
// against a local server. Needs ffmpeg and Linux, and `pnpm start` running in another terminal.
/* global document, window -- the functions given to page.evaluate run in the browser */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";

const SERVER = "http://localhost:3000";
/** The prompt, on a new line or after the invisible codes the shell prints before it. */
const READY = /(?:\n|\u001b\[[\d;?]*[a-zA-Z])\$ $/;
const size = { cols: 84, rows: 18 };
const root = join(import.meta.dirname, "..");
const xterm = dirname(createRequire(import.meta.url).resolve("@xterm/xterm/package.json"));
const work = mkdtempSync(join(tmpdir(), "snipbin-demo-"));

// Fake secrets, joined here so that no whole one is ever in the repository. The token changes colour
// part-way through. The password has no known format, so only its environment variable gives it away.
const yellow = "\u001b[33m";
const reset = "\u001b[0m";
const token = ["gh", "p_", "aB3", yellow, "dE5", "gH7jK9mN1pQ2rS4tU6vW8xY0zCaB3dE", reset].join("");
const password = ["otter", "violet", "kettle"].join("-");
writeFileSync(
  join(work, "build.log"),
  `\u001b[31mFAIL\u001b[0m deploy to staging\n  cloning with ${token}\n  vault replied ${password}\n  exit status 1\n`,
);

// The recording must not show a whole secret, so the log is printed through this instead of `cat`.
const setup = String.raw`shorten() { sed -E 's/(dE5)[A-Za-z0-9]+/\1…/; s/(otter-vi)[a-z-]+/\1…/' "$1"; }`;

const shell = spawn("script", ["-qfec", "bash --norc --noprofile", "/dev/null"], {
  cwd: work,
  env: { ...process.env, TERM: "xterm-256color", DEPLOY_PASSWORD: password, npm_config_update_notifier: "false" },
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 480 }, deviceScaleFactor: 2 });
const font = readFileSync(join(root, "apps/web/public/fonts/GeistMono-Variable.woff2")).toString("base64");
await page.setContent(`<style>
  @font-face { font-family: "Geist Mono"; src: url(data:font/woff2;base64,${font}); }
  body { margin: 0; background: #0c1017; } #terminal { display: inline-block; padding: 20px 24px; }
</style><div id="terminal"></div>`);
await page.addStyleTag({ path: join(xterm, "css/xterm.css") });
await page.addScriptTag({ path: join(xterm, "lib/xterm.js") });
await page.evaluate(async (dimensions) => {
  await document.fonts.load('15px "Geist Mono"');
  const theme = { background: "#0c1017", foreground: "#c7c7c7", red: "#e96770", yellow: "#ffd166" };
  window.terminal = new window.Terminal({ ...dimensions, theme, fontFamily: "Geist Mono", fontSize: 15, lineHeight: 1.3 });
  window.terminal.open(document.getElementById("terminal"));
  window.terminal.focus();
}, size);

let output = "";
shell.stdout.setEncoding("utf8").on("data", (text) => {
  output += text;
  void page.evaluate((chunk) => window.terminal.write(chunk), text);
});

/** Types a command the way a person would, then waits until the shell is ready for the next one. */
async function run(command, { typed = true } = {}) {
  for (const key of typed ? command : [command]) {
    shell.stdin.write(key);
    if (typed) await sleep(28);
  }
  if (typed) await sleep(300);
  output = "";
  shell.stdin.write("\r");
  const deadline = performance.now() + 15_000;
  while (!READY.test(output)) {
    if (performance.now() > deadline) throw new Error(`Still waiting for: ${command}\n${JSON.stringify(output.slice(-400))}`);
    await sleep(20);
  }
}

const frames = [];
let isRecording = false;
async function record() {
  for (isRecording = true; isRecording; ) {
    frames.push({ at: performance.now(), image: await page.locator("#terminal").screenshot() });
  }
}

try {
  await run(`PS1='$ '; stty cols ${size.cols} rows ${size.rows}; ${setup}; npx -y snipbin --version; clear`, { typed: false });
  const recording = record();
  await sleep(500);
  await run("# $DEPLOY_PASSWORD is set in this shell. Secrets are shortened here.");
  await run("shorten build.log");
  await sleep(1800);
  await run("npx snipbin --dry-run < build.log");
  await sleep(2200);
  await run(`npx snipbin --server ${SERVER} < build.log`);
  await sleep(3000);
  isRecording = false;
  await recording;

  const list = frames.map(({ at, image }, i) => {
    writeFileSync(join(work, `${i}.png`), image);
    const seconds = ((frames[i + 1]?.at ?? at + 100) - at) / 1000;
    return `file '${i}.png'\nduration ${seconds.toFixed(3)}`;
  });
  writeFileSync(join(work, "frames.txt"), list.join("\n"));
  const filter = "fps=15,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-i", join(work, "frames.txt"), "-vf", filter, join(root, "docs/demo.gif")]);
} finally {
  shell.kill();
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
