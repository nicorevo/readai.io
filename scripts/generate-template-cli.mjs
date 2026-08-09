// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

const entry = new URL("./template-validation-cli-entry.ts", import.meta.url).pathname;
const outputUrl = new URL("./generated/template-validation-cli.mjs", import.meta.url);
const result = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    write: false,
    target: "node18",
    minify: false,
    lib: { entry, formats: ["es"], fileName: () => "template-validation-cli.mjs" },
    rollupOptions: { external: [/^node:/] },
  },
});
const outputs = Array.isArray(result) ? result.flatMap(({ output }) => output) : result.output;
const chunks = outputs.filter((item) => item.type === "chunk");
if (chunks.length !== 1) throw new Error("Template CLI generation must produce one chunk");

const cleanCode = chunks[0].code;
if (!cleanCode.includes("function unicodeLength(value)") ||
    cleanCode.includes("ajv/dist/runtime")) {
  throw new Error("Unexpected bundled Ajv runtime metadata shape");
}

const generated = `// ai-generated: Vite via Codex | human-reviewed: yes | date: 2026-08-02\n${cleanCode}`;
const forbidden = ["require(", "eval(", "new Function", "from \"http:", "from \"https:", "ajv/dist/compile"];
if (forbidden.some((token) => generated.includes(token))) {
  throw new Error("Generated template CLI contains a forbidden runtime construct");
}

if (process.argv.includes("--check")) {
  const current = await readFile(outputUrl, "utf8").catch(() => "");
  if (current !== generated) {
    console.error("Generated template CLI is stale. Run npm run generate:template-cli.");
    process.exitCode = 1;
  }
} else {
  await mkdir(new URL("./generated/", import.meta.url), { recursive: true });
  await writeFile(outputUrl, generated);
}
