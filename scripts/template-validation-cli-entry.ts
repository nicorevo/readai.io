// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import { readFile } from "node:fs/promises";
import { loadTemplateYaml } from "../src/lib/template-runtime/templateLoader";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 1) return fail(2, "template-validation error code=invalid-arguments");

  let source: string;
  try {
    source = await readFile(args[0], "utf8");
  } catch {
    return fail(3, "template-validation error code=file-unreadable");
  }

  const result = loadTemplateYaml(source);
  if (result.ok) {
    process.stdout.write("template-validation ok\n");
    return;
  }

  for (const issue of result.issues) {
    const related = issue.relatedPaths?.length
      ? ` related=${issue.relatedPaths.join(",")}`
      : "";
    process.stderr.write(
      `template-validation failure stage=${result.stage} code=${issue.code} path=${issue.path}${related}\n`,
    );
  }
  process.exitCode = 4;
}

function fail(exitCode: number, message: string): void {
  process.stderr.write(`${message}\n`);
  process.exitCode = exitCode;
}

main().catch(() => fail(1, "template-validation error code=internal-failure"));
