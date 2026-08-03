// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { readFile } from "node:fs/promises";
import type { Plugin } from "vite";
import { loadTemplateYaml } from "../src/lib/template-runtime/templateLoader";

const VALIDATED_TEMPLATE_QUERY = "validated-template";
const MATERIALIZER_MODULE = "/src/lib/template-runtime/buildValidatedTemplate.ts";
const FORBIDDEN_BROWSER_MODULES = [
  ["yaml-package", "/node_modules/yaml/"],
  ["template-yaml-parser", "/templateYamlParser.ts"],
  ["yaml-ast-decoder", "/yamlAstDecoder.ts"],
  ["template-schema-boundary", "/templateSchemaBoundary.ts"],
  ["template-reference-validator", "/templateReferentialValidator.ts"],
  ["generated-schema-validator", "/generated/templateSchemaV1.js"],
] as const;

export function compileValidatedTemplateModule(source: string): string {
  const loaded = loadTemplateYaml(source);
  if (!loaded.ok) {
    const issue = loaded.issues[0];
    const metadata = issue
      ? `stage=${loaded.stage} code=${issue.code} path=${issue.path}`
      : `stage=${loaded.stage} code=unknown path=/`;
    throw new Error(`Template compilation failed: ${metadata}`);
  }

  const serializedPayload = quoteForModule(JSON.stringify(loaded.value));
  return [
    `import { materializeBuildValidatedTemplate } from ${JSON.stringify(MATERIALIZER_MODULE)};`,
    `const payload = JSON.parse(${serializedPayload});`,
    "export default materializeBuildValidatedTemplate(payload);",
    "",
  ].join("\n");
}

export function validatedTemplatePlugin(): Plugin {
  return {
    name: "validated-template-build-compiler",
    async load(id) {
      const sourcePath = validatedTemplateSourcePath(id);
      if (sourcePath === null) return null;

      this.addWatchFile(sourcePath);
      let source: string;
      try {
        source = await readFile(sourcePath, "utf8");
      } catch {
        throw new Error(
          "Template compilation failed: stage=read code=file-unreadable path=/",
        );
      }
      return compileValidatedTemplateModule(source);
    },
    generateBundle(_options, bundle) {
      const moduleIds = Object.values(bundle).flatMap((artifact) =>
        artifact.type === "chunk" ? Object.keys(artifact.modules) : []);
      const violations = findForbiddenBrowserTemplateModules(moduleIds);
      if (violations.length > 0) {
        this.error(
          `Browser bundle contains forbidden template modules: ${violations.join(", ")}`,
        );
      }
    },
  };
}

export function findForbiddenBrowserTemplateModules(
  moduleIds: readonly string[],
): string[] {
  return FORBIDDEN_BROWSER_MODULES
    .filter(([, fragment]) => moduleIds.some((id) => id.includes(fragment)))
    .map(([label]) => label);
}

function validatedTemplateSourcePath(id: string): string | null {
  const querySeparator = id.indexOf("?");
  if (querySeparator < 0) return null;

  const sourcePath = id.slice(0, querySeparator);
  const query = id.slice(querySeparator + 1);
  return query === VALIDATED_TEMPLATE_QUERY && sourcePath.endsWith(".yaml")
    ? sourcePath
    : null;
}

function quoteForModule(value: string): string {
  return JSON.stringify(value)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
