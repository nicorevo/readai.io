import MarkdownIt from "markdown-it";
import markdownItContainer from "markdown-it-container";
import Prism from "prismjs";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-json";
import "prismjs/components/prism-markup";
import katex from "katex";

const CALL_OUT_TYPES = ["note", "warning", "tip", "important", "caution"] as const;

function renderCodeBlock(str: string, lang: string): string {
  const normalizedLang = lang?.toLowerCase();

  if (normalizedLang && Prism.languages[normalizedLang]) {
    try {
      return Prism.highlight(str, Prism.languages[normalizedLang], normalizedLang);
    } catch {
      return MarkdownIt().utils.escapeHtml(str);
    }
  }

  return MarkdownIt().utils.escapeHtml(str);
}

function mathInline(state: any, silent: boolean): boolean {
  const start = state.pos;
  if (state.src[start] !== "$" || state.src[start + 1] === "$" || state.src[start - 1] === "\\") {
    return false;
  }

  let match = start + 1;
  while (true) {
    match = state.src.indexOf("$", match);
    if (match === -1) {
      return false;
    }
    if (state.src[match - 1] !== "\\") {
      break;
    }
    match += 1;
  }

  const content = state.src.slice(start + 1, match);
  if (!content || /\s$/.test(content) || /^\s/.test(content)) {
    return false;
  }

  if (!silent) {
    const token = state.push("math_inline", "math", 0);
    token.content = content;
  }

  state.pos = match + 1;
  return true;
}

function mathBlock(state: any, start: number, end: number, silent: boolean): boolean {
  let pos = state.bMarks[start] + state.tShift[start];
  const max = state.eMarks[start];

  if (state.src.slice(pos, pos + 2) !== "$$") {
    return false;
  }

  let firstLine = state.src.slice(pos + 2, max);
  let next = start;
  let content = "";
  let found = false;

  if (firstLine.trim().endsWith("$$")) {
    content = firstLine.trim().slice(0, -2);
    found = true;
  } else {
    next = start + 1;
    while (next < end) {
      const lineStart = state.bMarks[next] + state.tShift[next];
      const lineEnd = state.eMarks[next];
      const line = state.src.slice(lineStart, lineEnd);
      if (line.trim().endsWith("$$")) {
        content += "\n" + line.slice(0, line.lastIndexOf("$$"));
        found = true;
        break;
      }
      content += "\n" + line;
      next += 1;
    }
  }

  if (!found) {
    return false;
  }

  if (!silent) {
    const token = state.push("math_block", "math", 0);
    token.block = true;
    token.content = content.trim();
    token.map = [start, next + 1];
  }

  state.line = next + 1;
  return true;
}

function mathRenderer(tokens: any[], idx: number): string {
  const content = tokens[idx].content;
  try {
    return katex.renderToString(content, { throwOnError: false });
  } catch {
    return MarkdownIt().utils.escapeHtml(content);
  }
}

function mathBlockRenderer(tokens: any[], idx: number): string {
  const content = tokens[idx].content;
  try {
    return `<div class="math-block">${katex.renderToString(content, { displayMode: true, throwOnError: false })}</div>`;
  } catch {
    return `<pre>${MarkdownIt().utils.escapeHtml(content)}</pre>`;
  }
}

function mathPlugin(md: any) {
  md.inline.ruler.after("escape", "math_inline", mathInline);
  md.block.ruler.after("blockquote", "math_block", mathBlock, {
    alt: ["paragraph", "reference", "blockquote", "list"],
  });
  md.renderer.rules.math_inline = mathRenderer;
  md.renderer.rules.math_block = mathBlockRenderer;
}

const markdownIt = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  highlight: renderCodeBlock,
});

markdownIt.use(mathPlugin);

for (const type of CALL_OUT_TYPES) {
  markdownIt.use(markdownItContainer, `callout-${type}`, {
    validate(params: string) {
      return params.trim() === `callout-${type}`;
    },
    render(tokens: any[], idx: number) {
      if (tokens[idx].nesting === 1) {
        return `<div class="callout callout-${type}"><div class="callout-title">${type.toUpperCase()}</div>`;
      }
      return "</div>\n";
    },
  });
}

export function normalizeMarkdown(input: string): string {
  const unified = input.replace(/\r\n?/g, "\n").trim();

  const mathNormalized = unified
    .replace(/\\\[(.*?)\\\]/gs, "$$$$$1$$$$")
    .replace(/\\\((.*?)\\\)/gs, "$$$1$$")
    .replace(/\$\$\s*\n/g, "$$$$\n")
    .replace(/\n\s*\$\$/g, "\n$$$$");

  const lines = mathNormalized.split("\n");
  const transformedLines: string[] = [];
  let inCallout = false;
  let currentType = "";

  for (const line of lines) {
    const calloutMatch = line.match(/^> \[!(NOTE|WARNING|TIP|IMPORTANT|CAUTION)\]\s*$/i);
    if (calloutMatch) {
      if (inCallout) {
        transformedLines.push(":::");
      }
      currentType = calloutMatch[1].toLowerCase();
      transformedLines.push(`::: callout-${currentType}`);
      inCallout = true;
      continue;
    }

    if (inCallout) {
      const contentMatch = line.match(/^>\s?(.*)$/);
      if (contentMatch) {
        transformedLines.push(contentMatch[1]);
        continue;
      }
      transformedLines.push(":::");
      inCallout = false;
    }

    transformedLines.push(line);
  }

  if (inCallout) {
    transformedLines.push(":::");
  }

  return transformedLines.join("\n");
}

export function renderMarkdown(input: string): string {
  return markdownIt.render(normalizeMarkdown(input));
}
