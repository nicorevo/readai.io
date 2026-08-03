// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
export function jsonDeepEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (left === null || right === null || typeof left !== typeof right) return false;
  if (typeof left !== "object" || typeof right !== "object") return false;

  const leftIsArray = Array.isArray(left);
  if (leftIsArray !== Array.isArray(right)) return false;
  if (leftIsArray) {
    const rightArray = right as readonly unknown[];
    return left.length === rightArray.length &&
      left.every((value, index) => jsonDeepEqual(value, rightArray[index]));
  }

  const leftRecord = left as Readonly<Record<string, unknown>>;
  const rightRecord = right as Readonly<Record<string, unknown>>;
  const keys = Object.keys(leftRecord);
  if (keys.length !== Object.keys(rightRecord).length) return false;
  return keys.every((key) =>
    Object.prototype.hasOwnProperty.call(rightRecord, key) &&
    jsonDeepEqual(leftRecord[key], rightRecord[key]));
}
