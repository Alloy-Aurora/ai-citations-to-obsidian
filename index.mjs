const SOURCE_HEADING = /^(?:#{1,6}[ \t]+)?(?:sources|references|citations):?[ \t]*$/i;
const SOURCE_NUMBER = /^(?:\[(\d+)\](?!\()|(\d+)(?:[.):](?=\s|$)|$))\s*/;

function sourceNumber(value) {
  return value.replace(/^0+(?=\d)/, "");
}

function readSource(line) {
  const markdownLink = /^\[([^\]]+)\]\(<?(https?:\/\/[^\s<>]+?)>?\)$/i.exec(line);
  const bareUrl = /<?(https?:\/\/[^\s<>"`]+)>?/i.exec(line);
  if (!markdownLink && !bareUrl) return null;

  let url = markdownLink?.[2] || bareUrl[1];
  if (!markdownLink && line[bareUrl.index - 1] === "(" && url.endsWith(")")) url = url.slice(0, -1);
  try {
    const parsed = new URL(url);
    if (!parsed.hostname) return null;
  } catch {
    return null;
  }
  const label = markdownLink?.[1] || line.slice(0, bareUrl.index).replace(/[\s(:–—-]+$/, "");
  return { url, label };
}

function parseSources(text) {
  const sources = new Map();
  let next = 1n;
  let pending = null;
  for (const rawLine of text.split(/\r\n|\r|\n/)) {
    let line = rawLine.trim().replace(/^[-*+][ \t]+/, "");
    if (!line || SOURCE_HEADING.test(line)) continue;

    const numbered = SOURCE_NUMBER.exec(line);
    if (numbered) {
      const number = sourceNumber(numbered[1] || numbered[2]);
      pending = { number, label: "" };
      const index = BigInt(number);
      if (index >= next) next = index + 1n;
      line = line.slice(numbered[0].length);
    }

    const source = readSource(line);
    if (!source) {
      if (pending && line) pending.label = [pending.label, line].filter(Boolean).join(" ");
      continue;
    }

    const number = pending?.number ?? String(next++);
    if (!sources.has(number)) sources.set(number, { ...source, label: source.label || pending?.label || source.url });
    pending = null;
  }
  return sources;
}

function markdownParts(text) {
  const parts = [];
  let plain = [];
  let fence = null;
  for (const line of text.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) || []) {
    const content = line.replace(/[\r\n]+$/, "");
    const marker = /^(?:[ \t]*>[ \t]?)*[ \t]*(?:(?:[-+*]|\d+[.)])[ \t]+)?(`{3,}|~{3,})(.*)$/.exec(content);
    if (fence) {
      fence.lines.push(line);
      if (marker && marker[1][0] === fence.marker[0] && marker[1].length >= fence.marker.length && !marker[2].trim()) {
        fence.closed = true;
        fence = null;
      }
    } else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      if (plain.length) parts.push({ lines: plain });
      plain = [];
      fence = { marker: marker[1], closed: false, lines: [line] };
      parts.push(fence);
    } else {
      plain.push(line);
    }
  }
  if (plain.length) parts.push({ lines: plain });
  return parts;
}

function splitSourceBlock(parts) {
  const last = parts.at(-1);
  if (!last || last.marker) return new Map();
  const heading = last.lines.findLastIndex((line) => SOURCE_HEADING.test(line.trim()));
  if (heading === -1) return new Map();
  const sources = parseSources(last.lines.slice(heading + 1).join(""));
  if (sources.size) last.lines = last.lines.slice(0, heading);
  return sources;
}

function replaceMarkers(text, sources) {
  // Match inline code as a whole, then consider standalone numeric brackets.
  const tokens = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|(?<![!\[])\[(\d+(?:[ \t]*,[ \t]*\d+)*)\](?![(:\]])/g;
  return text.replace(tokens, (marker, codeTicks, group, offset) => {
    if (codeTicks) return marker;
    let start = offset;
    while (text[start - 1] === "\\") start--;
    if ((offset - start) % 2) return marker;
    const numbers = group.split(/[ \t]*,[ \t]*/);
    if (!numbers.some((number) => sources.has(sourceNumber(number)))) return marker;
    return numbers.map((number) => {
      const key = sourceNumber(number);
      return sources.has(key) ? `[^${key}]` : `[${number}]`;
    }).join("");
  });
}

function sourceLink({ label, url }) {
  const safeLabel = label.replace(/[\\[\]]/g, "\\$&");
  const destination = url.replace(/[<>\\]/g, (character) => encodeURIComponent(character));
  return `[${safeLabel}](<${destination}>)`;
}

export function formatCitations(body, sourcesText, { style = "footnotes" } = {}) {
  if (style !== "footnotes" && style !== "callout") throw new RangeError(`Unknown style: ${style}`);
  const parts = markdownParts(body);
  const sources = sourcesText === undefined ? splitSourceBlock(parts) : parseSources(sourcesText);
  if (!sources.size) return body;

  // Keep the references visible even if the pasted answer ends in an open fence.
  const last = parts.at(-1);
  const unclosed = last?.closed === false ? parts.pop().lines.join("") : "";
  const output = parts.map((part) => {
    const text = part.lines.join("");
    return !part.marker && style === "footnotes" ? replaceMarkers(text, sources) : text;
  }).join("");
  const eol = /\r\n|\r|\n/.exec(body)?.[0] || "\n";
  const gap = !output || /\n[ \t]*\n$/.test(output.replace(/\r\n?/g, "\n")) ? ""
    : /[\r\n]$/.test(output) ? eol : eol.repeat(2);
  const lines = [...sources].map(([number, source]) => style === "footnotes"
    ? `[^${number}]: ${sourceLink(source)}`
    : `> - [${number}] ${sourceLink(source)}`);
  if (style === "callout") lines.unshift("> [!cite] Sources");
  return output + gap + lines.join(eol) + eol + (unclosed ? eol + unclosed : "");
}
