// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import type { RuntimeState, RuntimeValue } from "./declarativeFieldRuntime";
import {
  evaluateRuntimeCondition,
  evaluateTemplateProgression,
} from "./declarativeTemplateProgression";
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";
import {
  viewValidatedTemplate,
  type FieldType,
  type OutputBlockModel,
} from "./validatedTemplateModel";

export type CompileRuntimeMarkdownResult =
  | Readonly<{ ok: true; markdown: string }>
  | Readonly<{ ok: false; code: "incomplete-state" }>;

const MARKDOWN_PUNCTUATION = /[\\`*{}\[\]()#+.!|<>:/_$~-]/g;

export function compileRuntimeMarkdown(
  validated: ValidatedTemplateStructure,
  state: RuntimeState,
): CompileRuntimeMarkdownResult {
  const progression = evaluateTemplateProgression(validated, state);
  if (!progression.complete) return Object.freeze({ ok: false, code: "incomplete-state" });

  const model = viewValidatedTemplate(validated);
  const fieldTypes = new Map(model.fields.map(({ id, type }) => [id, type]));
  const blocks = model.output.blocks
    .map((block) => renderBlock(block, progression.activeValues, fieldTypes))
    .filter((block): block is string => block !== undefined && block.length > 0);
  return Object.freeze({ ok: true, markdown: `${blocks.join("\n\n")}\n` });
}

function renderBlock(
  block: OutputBlockModel,
  values: Readonly<Record<string, RuntimeValue>>,
  fieldTypes: ReadonlyMap<string, FieldType>,
): string | undefined {
  if (block.type === "conditional-section") {
    if (!block.condition || !evaluateRuntimeCondition(block.condition, values)) return undefined;
    const children = (block.blocks ?? [])
      .map((child) => renderBlock(child, values, fieldTypes))
      .filter((child): child is string => child !== undefined && child.length > 0);
    return [`## ${escapeMarkdown(block.title ?? "")}`, ...children].join("\n\n");
  }
  if (block.type === "table") return renderTable(block, values, fieldTypes);
  if (block.type === "list") return renderList(block, values);

  const source = block.field ? readDisplayValue(values, block.field) : block.text;
  if (source === undefined) return undefined;
  const escaped = block.field && fieldTypes.get(block.field) === "date"
    ? source
    : escapeMarkdown(source);
  if (block.type === "heading") return `${"#".repeat(block.level ?? 1)} ${escaped}`;
  if (block.type === "paragraph") return escaped;
  return `**${escapeMarkdown(block.label ?? "")}:** ${escaped}`;
}

function renderTable(
  block: OutputBlockModel,
  values: Readonly<Record<string, RuntimeValue>>,
  fieldTypes: ReadonlyMap<string, FieldType>,
): string {
  const columns = block.columns ?? [];
  const headers = columns.map(({ header }) => escapeMarkdown(header));
  const cells = columns.map(({ field }) => {
    const value = readDisplayValue(values, field);
    return value === undefined ? "" : fieldTypes.get(field) === "date" ? value : escapeMarkdown(value);
  });
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    `| ${cells.join(" | ")} |`,
  ].join("\n");
}

function renderList(
  block: OutputBlockModel,
  values: Readonly<Record<string, RuntimeValue>>,
): string | undefined {
  const value = block.field ? values[block.field] : undefined;
  if (!Array.isArray(value) || value.length === 0) return undefined;
  return value.map((item, index) => {
    const marker = block.style === "ordered" ? `${index + 1}.` : "-";
    return `${marker} ${escapeMarkdown(item)}`;
  }).join("\n");
}

function readDisplayValue(
  values: Readonly<Record<string, RuntimeValue>>,
  fieldId: string,
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(values, fieldId)) return undefined;
  const value = values[fieldId];
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Sì" : "No";
  return String(value);
}

function escapeMarkdown(value: string): string {
  return value
    .replace(/\r\n?|\n/g, " ")
    .replace(/&/g, "&amp;")
    .replace(MARKDOWN_PUNCTUATION, (character) => `&#${character.charCodeAt(0)};`);
}
