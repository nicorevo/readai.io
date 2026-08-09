// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { parseAllDocuments } from "yaml";
import { decodeYamlAst, type DecodedYamlRecord, type YamlAstFailureCode } from "./yamlAstDecoder";

export type TemplateYamlFailureCode =
  | YamlAstFailureCode
  | "input-too-large"
  | "multiple-documents"
  | "unsupported-directive"
  | "duplicate-key";

export type TemplateYamlResult =
  | { readonly ok: true; readonly value: DecodedYamlRecord }
  | { readonly ok: false; readonly code: TemplateYamlFailureCode };

const MAX_INPUT_BYTES = 65536;

export function parseTemplateYaml(source: string): TemplateYamlResult {
  if (new TextEncoder().encode(source).byteLength > MAX_INPUT_BYTES) {
    return { ok: false, code: "input-too-large" };
  }

  try {
    const documents = parseAllDocuments(source, {
      version: "1.2",
      schema: "core",
      uniqueKeys: true,
      prettyErrors: false,
      strict: true,
      logLevel: "silent",
    });
    if (documents.length !== 1) return { ok: false, code: "multiple-documents" };
    const document = documents[0];

    const errorCode = document.errors.map(({ code }) => code).find(Boolean);
    if (errorCode === "MULTIPLE_DOCS") return { ok: false, code: "multiple-documents" };
    if (errorCode === "DUPLICATE_KEY") return { ok: false, code: "duplicate-key" };
    if (errorCode) return { ok: false, code: "invalid-yaml" };
    if (document.directives.yaml.explicit || document.directives.yaml.version !== "1.2") {
      return { ok: false, code: "unsupported-directive" };
    }
    if (document.warnings.length > 0) {
      const isTagWarning = document.warnings.some(({ code }) => code === "TAG_RESOLVE_FAILED");
      return { ok: false, code: isTagWarning ? "unsupported-tag" : "invalid-yaml" };
    }

    return decodeYamlAst(document.contents);
  } catch {
    return { ok: false, code: "invalid-yaml" };
  }
}
