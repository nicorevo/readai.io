// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { readFile, writeFile } from "node:fs/promises";
import Ajv2020 from "ajv/dist/2020.js";
import standaloneCode from "ajv/dist/standalone/index.js";

const schemaUrl = new URL("../schemas/template-v1.schema.json", import.meta.url);
const outputUrl = new URL("../src/lib/template-runtime/generated/templateSchemaV1.js", import.meta.url);
const schema = JSON.parse(await readFile(schemaUrl, "utf8"));
const ajv = new Ajv2020({
  strict: true,
  allErrors: true,
  coerceTypes: false,
  useDefaults: false,
  removeAdditional: false,
  code: { source: true, esm: true, lines: true },
});
const standalone = standaloneCode(ajv, ajv.compile(schema));
const allowedHelpers = new Set([
  "ajv/dist/runtime/equal",
  "ajv/dist/runtime/ucs2length",
]);
const foundHelpers = new Set();
const esmStandalone = standalone.replace(
  /^const (\w+) = require\("(ajv\/dist\/runtime\/(?:equal|ucs2length))"\)\.default;$/gm,
  (_line, identifier, moduleName) => {
    foundHelpers.add(moduleName);
    if (moduleName === "ajv/dist/runtime/equal") {
      return `import { jsonDeepEqual as ${identifier} } from "../jsonDeepEqual";`;
    }
    return `import { unicodeLength as ${identifier} } from "../unicodeLength";`;
  },
);

if (esmStandalone.includes("require(") ||
    foundHelpers.size !== allowedHelpers.size ||
    [...foundHelpers].some((helper) => !allowedHelpers.has(helper))) {
  throw new Error("Unexpected Ajv standalone runtime helper shape");
}

const generated = `// ai-generated: Ajv standalone via Codex | human-reviewed: yes | date: 2026-08-02\n${esmStandalone}`;

if (process.argv.includes("--check")) {
  const current = await readFile(outputUrl, "utf8").catch(() => "");
  if (current !== generated) {
    console.error("Generated template schema validator is stale. Run npm run generate:template-schema.");
    process.exitCode = 1;
  }
} else {
  await writeFile(outputUrl, generated);
}
