// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { isAlias, isMap, isPair, isScalar, isSeq } from "yaml";

export type YamlAstFailureCode =
  | "invalid-yaml"
  | "unsupported-alias"
  | "unsupported-tag"
  | "unsupported-key"
  | "unsupported-scalar"
  | "resource-limit";

type JsonPrimitive = null | boolean | number | string;
type JsonValue = JsonPrimitive | JsonArray | JsonObject;
interface JsonArray extends Array<JsonValue> {}
interface JsonObject { [key: string]: JsonValue }
type Frame = { node: unknown; parent: JsonArray | JsonObject; key: string | number; depth: number };
declare const decodedYamlRecord: unique symbol;
export type DecodedYamlRecord = Readonly<Record<string, unknown>> & { readonly [decodedYamlRecord]: true };
type DecodeResult = { ok: true; value: DecodedYamlRecord } | { ok: false; code: YamlAstFailureCode };

const MAX_DEPTH = 64;
const MAX_NODES = 4096;
const MAX_COLLECTION_ITEMS = 1024;
const MAX_SCALAR_LENGTH = 16384;

export function decodeYamlAst(root: unknown): DecodeResult {
  if (!isMap(root)) return { ok: false, code: "invalid-yaml" };
  const rootMetadata = root as { anchor?: string; tag?: string };
  if (rootMetadata.anchor) return { ok: false, code: "unsupported-alias" };
  if (rootMetadata.tag) return { ok: false, code: "unsupported-tag" };

  const output: JsonObject = Object.create(null);
  const containers: Array<JsonArray | JsonObject> = [output];
  const stack: Frame[] = [];
  let nodes = 1;

  const rootResult = addMapItems(root, output, 0, stack);
  if (rootResult) return rootResult;

  while (stack.length > 0) {
    const { node, parent, key, depth } = stack.pop()!;
    nodes += 1;
    if (nodes > MAX_NODES || depth > MAX_DEPTH) return { ok: false, code: "resource-limit" };
    if (isAlias(node)) return { ok: false, code: "unsupported-alias" };

    const metadata = node as { anchor?: string; tag?: string } | null;
    if (metadata?.anchor) return { ok: false, code: "unsupported-alias" };
    if (metadata?.tag) return { ok: false, code: "unsupported-tag" };

    if (isScalar(node)) {
      const value = node.value;
      if (typeof value === "string" && value.length > MAX_SCALAR_LENGTH) return { ok: false, code: "resource-limit" };
      if (typeof value === "number" && !Number.isFinite(value)) return { ok: false, code: "unsupported-scalar" };
      if (value !== null && !["string", "number", "boolean"].includes(typeof value)) {
        return { ok: false, code: "unsupported-scalar" };
      }
      assign(parent, key, value as null | boolean | number | string);
      continue;
    }

    if (isSeq(node)) {
      if (node.items.length > MAX_COLLECTION_ITEMS) return { ok: false, code: "resource-limit" };
      const value: JsonArray = [];
      assign(parent, key, value);
      containers.push(value);
      for (let index = node.items.length - 1; index >= 0; index -= 1) {
        stack.push({ node: node.items[index], parent: value, key: index, depth: depth + 1 });
      }
      continue;
    }

    if (isMap(node)) {
      if (node.items.length > MAX_COLLECTION_ITEMS) return { ok: false, code: "resource-limit" };
      const value: JsonObject = Object.create(null);
      assign(parent, key, value);
      containers.push(value);
      const failure = addMapItems(node, value, depth, stack);
      if (failure) return failure;
      continue;
    }

    return { ok: false, code: "invalid-yaml" };
  }

  for (let index = containers.length - 1; index >= 0; index -= 1) Object.freeze(containers[index]);
  return { ok: true, value: output as DecodedYamlRecord };
}

function addMapItems(
  map: { items: unknown[] },
  parent: JsonObject,
  depth: number,
  stack: Frame[],
): { ok: false; code: YamlAstFailureCode } | undefined {
  if (map.items.length > MAX_COLLECTION_ITEMS) return { ok: false, code: "resource-limit" };
  for (let index = map.items.length - 1; index >= 0; index -= 1) {
    const pair = map.items[index];
    if (!isPair(pair) || !isScalar(pair.key) || typeof pair.key.value !== "string") return { ok: false, code: "unsupported-key" };
    if (pair.key.value.length > MAX_SCALAR_LENGTH) return { ok: false, code: "resource-limit" };
    const metadata = pair.key as { anchor?: string; tag?: string };
    if (metadata.anchor) return { ok: false, code: "unsupported-alias" };
    if (metadata.tag) return { ok: false, code: "unsupported-tag" };
    stack.push({ node: pair.value, parent, key: pair.key.value, depth: depth + 1 });
  }
}

function assign(parent: JsonArray | JsonObject, key: string | number, value: JsonValue): void {
  if (Array.isArray(parent)) parent[key as number] = value;
  else Object.defineProperty(parent, key, { value, enumerable: true, writable: true, configurable: true });
}
