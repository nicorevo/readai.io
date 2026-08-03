declare module "markdown-it-katex" {
  import { PluginSimple } from "markdown-it";
  const plugin: PluginSimple;
  export default plugin;
}

declare module "markdown-it-container" {
  import { PluginSimple } from "markdown-it";
  const plugin: PluginSimple;
  export default plugin;
}

declare module "prismjs/components/index.js" {
  import { loadLanguages } from "prismjs";
  const load: typeof loadLanguages;
  export default load;
}

// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
declare module "*?validated-template" {
  const template: import("./template-runtime/templateSchemaBoundary").ValidatedTemplateStructure;
  export default template;
}
