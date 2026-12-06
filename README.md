# AI citations to Obsidian

Convert numbered citations from pasted AI answers to Obsidian footnotes or a `[!cite]` source callout. Runs locally with Node.js 20+ and no dependencies. MIT licensed.

## CLI

Run from this directory. Leave off the input filename to read from stdin. Output goes to stdout so you can redirect it into a note.

```sh
node bin/cli.mjs [--style footnotes|callout] [--sources sources.txt] [note.md|-]
```

Use a final `Sources`, `References`, or `Citations` section for a single pasted file. Use `--sources` for a separate list. The list accepts `1. Title - URL`, `[1] Title` followed by a URL, `1) [Title](URL)`, or bare URLs numbered in order. With footnotes, matching markers become `[^n]` and missing sources keep their bracketed markers. With callouts, the original markers refer to numbered entries in the `[!cite]` ledger. Fenced code is preserved in both styles.

### Examples

1. **Footnotes from a pasted note.** `examples/footnotes.input.md` contains `[1]` and `[1, 2]` together with a numbered Sources section. The output matches `examples/footnotes.output.md`.

   ```sh
   node bin/cli.mjs examples/footnotes.input.md > note.md
   ```

2. **Callout from stdin.** `examples/callout.input.md` uses a plain URL list. The output matches `examples/callout.output.md`.

   ```sh
   cat examples/callout.input.md | node bin/cli.mjs --style callout > note.md
   ```

3. **Separate sources, code, and unresolved numbers.** The input contains a code fence and citations `[4, 99]`. Only `[4]` resolves. The output matches `examples/unresolved.output.md`.

   ```sh
   node bin/cli.mjs --sources examples/unresolved.sources.txt examples/unresolved.input.md > note.md
   ```

## Library

```js
import { formatCitations } from "./index.mjs";

const markdown = formatCitations("A result [1].", "1. Paper - https://example.org/paper");
```

Pass `undefined` for the second argument to use a source block in the note, or `{ style: "callout" }` as the third argument for a callout. Run the fixtures and CLI tests with `node test.mjs`.

[Use the browser-based Citation Formatter](https://cite.alloymemo.com/tools/citation-formatter?utm_source=github).
