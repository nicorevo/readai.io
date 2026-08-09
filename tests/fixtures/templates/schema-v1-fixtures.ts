// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
const guidance = {
  purpose: "Raccogliere il valore richiesto dal campo.",
  explanation: "Inserisci un valore coerente con la domanda.",
  validExamples: ["Valore pertinente"],
  invalidExamples: ["Risposta non pertinente"],
  semanticCriteria: ["Il valore risponde direttamente alla domanda."],
  clarificationTopics: ["Chiedere il dettaglio mancante senza suggerire la risposta."],
};

const identity = {
  schemaVersion: 1,
  template: {
    id: "event-record",
    version: 1,
    language: "it",
    title: "Scheda evento",
    purpose: "Raccogliere le informazioni essenziali di un evento.",
  },
  provenance: {
    sourceKind: "pdf",
    promptVersion: "1.0.0",
    provider: "gemini-pro",
    generatedAt: "2026-07-25T18:00:00Z",
  },
  review: {
    status: "approved",
    functionalReviewedAt: "2026-07-25T19:00:00Z",
    developerReviewedAt: "2026-07-25T20:00:00Z",
  },
  conversation: {
    maxClarificationsPerField: 2,
    allowUserOverrideAfterClarification: true,
  },
};

export const minimalTemplateFixture = {
  ...identity,
  fields: [{
    id: "title",
    type: "string",
    required: true,
    question: "Qual è il titolo dell'evento?",
    guidance,
    validation: { kind: "string", trim: true, minLength: 1, maxLength: 160 },
  }],
  rules: [],
  output: {
    format: "markdown",
    blocks: [{ type: "heading", level: 1, field: "title" }],
  },
};

export const maximalTemplateFixture = {
  ...identity,
  fields: [
    { id: "title", type: "string", required: true, question: "Titolo?", guidance, validation: { kind: "string", trim: true, minLength: 1, maxLength: 160 } },
    { id: "event-date", type: "date", required: true, question: "Data?", guidance, validation: { kind: "date", locale: "it-IT", inputFormats: ["iso-date", "it-day-month-year", "it-relative-date"], outputFormat: "iso-date" } },
    { id: "end-date", type: "date", required: false, question: "Data di fine?", guidance, validation: { kind: "date", locale: "it-IT", inputFormats: ["iso-date", "it-day-month-year"], outputFormat: "iso-date" } },
    { id: "category", type: "enum", required: true, question: "Categoria?", guidance, validation: { kind: "enum", options: ["Pubblico", "Privato", "Altro"], caseSensitive: false } },
    { id: "participants", type: "string-list", required: false, question: "Partecipanti?", guidance, validation: { kind: "string-list", trimItems: true, minItems: 0, maxItems: 100, minItemLength: 1, maxItemLength: 160 } },
    { id: "remote", type: "boolean", required: false, question: "Da remoto?", guidance, validation: { kind: "boolean", locale: "it-IT", trueValues: ["sì", "si"], falseValues: ["no"] } },
    { id: "capacity", type: "integer", required: false, question: "Capienza?", guidance, validation: { kind: "integer", inputFormat: "plain-integer", minimum: 0, maximum: 100000 } },
    { id: "cost", type: "decimal", required: false, question: "Costo?", guidance, validation: { kind: "decimal", locale: "it-IT", inputFormat: "it-decimal", minimum: 0, maximum: 1000000, decimalPlaces: 2 } },
  ],
  rules: [
    { kind: "visible-if", target: "cost", condition: { field: "category", operator: "not-equals", value: "Pubblico" } },
    { kind: "required-if", target: "capacity", condition: { field: "remote", operator: "equals", value: false } },
    { kind: "date-order", earlierField: "event-date", laterField: "end-date" },
    { kind: "mutually-exclusive", fields: ["remote", "capacity"] },
    { kind: "at-least-one", fields: ["title", "category"] },
  ],
  output: {
    format: "markdown",
    blocks: [
      { type: "heading", level: 1, field: "title" },
      { type: "paragraph", text: "Informazioni principali" },
      { type: "label-value", label: "Data", field: "event-date" },
      { type: "table", columns: [{ header: "Categoria", field: "category" }, { header: "Capienza", field: "capacity" }] },
      { type: "list", style: "unordered", field: "participants" },
      { type: "conditional-section", title: "Costo", condition: { field: "cost", operator: "is-not-empty" }, blocks: [{ type: "label-value", label: "Costo", field: "cost" }] },
    ],
  },
};

export const invalidTemplateFixtures = [
  { name: "source content in provenance", candidate: { ...minimalTemplateFixture, provenance: { ...identity.provenance, sourceText: "private" } } },
  { name: "executable rule", candidate: { ...minimalTemplateFixture, rules: [{ kind: "execute", expression: "alert(1)" }] } },
  { name: "raw HTML output", candidate: { ...minimalTemplateFixture, output: { format: "markdown", blocks: [{ type: "raw-html", html: "<script>" }] } } },
];
