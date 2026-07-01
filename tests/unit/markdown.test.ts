import { describe, expect, it } from "vitest";
import { normalizeMarkdown, renderMarkdown } from "../../src/lib/markdown";

const sample = `# Titolo\n\n> [!NOTE]\n> Questo è un callout di esempio.\n\nUna formula inline: $E=mc^2$.\n\n\\[\\frac{a}{b}\\]\n\n
describe\n\n
test`;

describe("Markdown utilities", () => {
  it("normalizes common AI math delimiters and callouts", () => {
    const normalized = normalizeMarkdown(sample);
    expect(normalized).toContain("::: callout-note");
    expect(normalized).toContain("$$\\frac{a}{b}$$");
  });

  it("renders markdown into HTML", () => {
    const html = renderMarkdown(sample);
    expect(html).toContain("<h1>");
    expect(html).toContain("callout-note");
    expect(html).toContain("E=mc^2");
  });
});
