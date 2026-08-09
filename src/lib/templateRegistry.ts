// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
import type { ValidatedTemplateStructure } from "./template-runtime/templateSchemaBoundary";
import { viewValidatedTemplate } from "./template-runtime/validatedTemplateModel";

export type TemplateDefinitionRegistry = Readonly<{
  get(id: string): ValidatedTemplateStructure | undefined;
  list(): readonly ValidatedTemplateStructure[];
}>;

export function createTemplateDefinitionRegistry(
  definitions: readonly ValidatedTemplateStructure[],
): TemplateDefinitionRegistry {
  const byId = new Map<string, ValidatedTemplateStructure>();
  for (const definition of definitions) {
    const id = viewValidatedTemplate(definition).template.id;
    if (byId.has(id)) {
      throw new TypeError(`Duplicate template definition: ${id}`);
    }
    byId.set(id, definition);
  }
  const ordered = Object.freeze([...definitions]);
  return Object.freeze({
    get: (id: string) => byId.get(id),
    list: () => Object.freeze([...ordered]),
  });
}
