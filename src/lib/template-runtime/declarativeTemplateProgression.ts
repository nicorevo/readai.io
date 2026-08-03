// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";
import {
  type FieldRuntimeIssue,
  type RuntimeState,
  type RuntimeValue,
  type SetFieldResult,
} from "./declarativeFieldRuntime";
import {
  viewValidatedTemplate,
  type Condition,
  type TemplateRuleModel,
} from "./validatedTemplateModel";

export type TemplateProgression = Readonly<{
  visibleFieldIds: readonly string[];
  requiredFieldIds: readonly string[];
  activeValues: Readonly<Record<string, RuntimeValue>>;
  nextFieldId?: string;
  complete: boolean;
  issues: readonly FieldRuntimeIssue[];
}>;

export function evaluateTemplateProgression(
  validated: ValidatedTemplateStructure,
  state: RuntimeState,
): TemplateProgression {
  const model = viewValidatedTemplate(validated);
  const visibleRules = model.rules.filter(
    (rule): rule is Extract<TemplateRuleModel, { kind: "visible-if" }> => rule.kind === "visible-if",
  );
  const visibleMemo = new Map<string, boolean>();
  const isVisible = (fieldId: string): boolean => {
    const memoized = visibleMemo.get(fieldId);
    if (memoized !== undefined) return memoized;
    const rules = visibleRules.filter(({ target }) => target === fieldId);
    const visible = rules.every(({ condition }) =>
      isVisible(condition.field) && evaluateRuntimeCondition(condition, state.values));
    visibleMemo.set(fieldId, visible);
    return visible;
  };
  const visibleFieldIds = model.fields.map(({ id }) => id).filter(isVisible);
  const visible = new Set(visibleFieldIds);
  const activeValues = Object.freeze(Object.fromEntries(
    Object.entries(state.values).filter(([fieldId]) => visible.has(fieldId)),
  ));
  const requiredFieldIds = model.fields
    .filter((field) => visible.has(field.id) && (
      field.required || model.rules.some((rule) =>
        rule.kind === "required-if" && rule.target === field.id
        && isVisible(rule.condition.field) && evaluateRuntimeCondition(rule.condition, activeValues))
    ))
    .map(({ id }) => id);
  const required = new Set(requiredFieldIds);
  const nextFieldId = visibleFieldIds.find((fieldId) =>
    !hasValue(activeValues, fieldId) && (!state.skippedFieldIds.includes(fieldId) || required.has(fieldId)));
  const issues = evaluateCrossFieldRules(model.rules, activeValues, state, visible);

  return Object.freeze({
    visibleFieldIds: Object.freeze(visibleFieldIds),
    requiredFieldIds: Object.freeze(requiredFieldIds),
    activeValues,
    ...(nextFieldId ? { nextFieldId } : {}),
    complete: nextFieldId === undefined && issues.length === 0,
    issues,
  });
}

export function skipRuntimeField(
  validated: ValidatedTemplateStructure,
  state: RuntimeState,
  fieldId: string,
): SetFieldResult {
  const model = viewValidatedTemplate(validated);
  if (!model.fields.some(({ id }) => id === fieldId)) return failure(fieldId, "unknown-field");
  const progression = evaluateTemplateProgression(validated, state);
  if (!progression.visibleFieldIds.includes(fieldId) || progression.requiredFieldIds.includes(fieldId)) {
    return failure(fieldId, "rule-violation");
  }
  const skippedFieldIds = Object.freeze([...new Set([...state.skippedFieldIds, fieldId])]);
  const values = Object.freeze(Object.fromEntries(
    Object.entries(state.values).filter(([existingId]) => existingId !== fieldId),
  ));
  const nextState = Object.freeze({ values, skippedFieldIds });
  return Object.freeze({ ok: true, state: nextState });
}

export function evaluateRuntimeCondition(
  condition: Condition,
  values: Readonly<Record<string, RuntimeValue>>,
): boolean {
  const present = hasValue(values, condition.field);
  const value = values[condition.field];
  if (condition.operator === "is-empty") return !present;
  if (condition.operator === "is-not-empty") return present;
  if (!present) return false;
  if (condition.operator === "includes") {
    return Array.isArray(value) && value.includes(condition.value as string);
  }
  return condition.operator === "equals" ? value === condition.value : value !== condition.value;
}

function evaluateCrossFieldRules(
  rules: readonly TemplateRuleModel[],
  values: Readonly<Record<string, RuntimeValue>>,
  state: RuntimeState,
  visible: ReadonlySet<string>,
): readonly FieldRuntimeIssue[] {
  const issues: FieldRuntimeIssue[] = [];
  for (const rule of rules) {
    if (rule.kind === "date-order") {
      const earlier = values[rule.earlierField];
      const later = values[rule.laterField];
      if (typeof earlier === "string" && typeof later === "string" && earlier > later) {
        issues.push(issue(rule.laterField));
      }
    } else if (rule.kind === "mutually-exclusive") {
      const populated = rule.fields.filter((fieldId) => visible.has(fieldId) && hasValue(values, fieldId));
      if (populated.length > 1) issues.push(issue(populated[1]));
    } else if (rule.kind === "at-least-one") {
      const active = rule.fields.filter((fieldId) => visible.has(fieldId));
      const resolved = active.every((fieldId) =>
        hasValue(values, fieldId) || state.skippedFieldIds.includes(fieldId));
      if (resolved && !active.some((fieldId) => hasValue(values, fieldId))) {
        issues.push(issue(active[0] ?? rule.fields[0]));
      }
    }
  }
  return Object.freeze(issues);
}

function hasValue(values: Readonly<Record<string, RuntimeValue>>, fieldId: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(values, fieldId)) return false;
  const value = values[fieldId];
  return value !== "" && (!Array.isArray(value) || value.length > 0);
}

function issue(field: string): FieldRuntimeIssue {
  return Object.freeze({ field, code: "rule-violation" });
}

function failure(field: string, code: "unknown-field" | "rule-violation"): SetFieldResult {
  return Object.freeze({ ok: false, issues: Object.freeze([Object.freeze({ field, code })]) });
}
