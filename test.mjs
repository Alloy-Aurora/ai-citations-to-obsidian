import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { formatCitations } from "./index.mjs";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => readFileSync(new URL(`./examples/${file}`, import.meta.url), "utf8");
const cli = (args, input) => spawnSync(process.execPath, ["bin/cli.mjs", ...args], {
  cwd, input, encoding: "utf8",
});

for (const fixture of [
  { name: "footnotes", args: ["examples/footnotes.input.md"] },
  { name: "callout", args: ["--style", "callout"], style: "callout", stdin: true },
  { name: "unresolved", args: ["--sources", "examples/unresolved.sources.txt", "examples/unresolved.input.md"], sources: "unresolved.sources.txt" },
]) {
  test(`${fixture.name} fixture matches through the library and CLI`, () => {
    const body = read(`${fixture.name}.input.md`);
    const expected = read(`${fixture.name}.output.md`);
    const sources = fixture.sources ? read(fixture.sources) : undefined;
    assert.equal(formatCitations(body, sources, { style: fixture.style }), expected);
    const result = cli(fixture.args, fixture.stdin ? body : "");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, expected);
  });
}

test("keeps extended and tilde fences, line endings, and code containing source headings", () => {
  const fence = "  ````md\r\n```\r\nSources\r\nhttps://example.org/code\r\n[1]\r\n  ````\r\n";
  const tilde = "> ~~~txt\r\n> [1, 2]\r\n> ~~~\r\n";
  const body = `Prose [1].\r\n\r\n${fence}${tilde}\r\nSources\r\nhttps://example.org/real\r\n`;
  const expected = `Prose [^1].\r\n\r\n${fence}${tilde}\r\n[^1]: [https://example.org/real](<https://example.org/real>)\r\n`;
  assert.equal(formatCitations(body), expected);
  assert.equal(formatCitations(fence), fence);
});

test("puts a ledger before an unterminated fence without touching the fence", () => {
  const fence = "```js\n[1]";
  const result = formatCitations(`Then [1].\n\n${fence}`, "1. https://example.org/real");
  assert.match(result, /^Then \[\^1\]\.\n\n\[\^1\]:/);
  assert.ok(result.endsWith(`\n\n${fence}`));
});

test("preserves missing groups, inline links, and escapes and keeps source numbering", () => {
  const body = "[7][8] and [99, 100]; literal \\[7]; `code [7]`; [7](https://example.org/link)";
  const result = formatCitations(body, "7. First title (https://example.org/first)\nhttps://example.org/second");
  assert.equal(result.split("\n", 1)[0], "[^7][^8] and [99, 100]; literal \\[7]; `code [7]`; [7](https://example.org/link)");
  assert.match(result, /\[\^7\]: \[First title\]\(<https:\/\/example\.org\/first>\)/);
  assert.match(result, /\[\^8\]:/);
  assert.equal(formatCitations("Keep [7].\n\nSources\n7. Missing URL"), "Keep [7].\n\nSources\n7. Missing URL");
});

test("CLI reports unsupported styles and provides help", () => {
  const invalid = cli(["--style", "endnotes"], "");
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Unknown style/);
  const help = cli(["--help"], "");
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage:/);
});
