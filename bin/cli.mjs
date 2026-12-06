#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { formatCitations } from "../index.mjs";

const usage = `Usage: ai-citations-to-obsidian [--style footnotes|callout] [--sources sources.txt] [note.md|-]
Read a Markdown file or stdin and write the formatted note to stdout.
Without --sources, read a final Sources or References section in the note.
`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      style: { type: "string", default: "footnotes" },
      sources: { type: "string" },
    },
  });
  if (values.help) {
    process.stdout.write(usage);
  } else {
    if (positionals.length > 1) throw new Error("Expected one Markdown input file.");
    const input = positionals[0];
    const body = readFileSync(!input || input === "-" ? 0 : input, "utf8");
    const sources = values.sources === undefined ? undefined : readFileSync(values.sources, "utf8");
    process.stdout.write(formatCitations(body, sources, { style: values.style }));
  }
} catch (error) {
  process.stderr.write(`${error.message}\n${usage}`);
  process.exitCode = 1;
}
