<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-27 -->
# READAI.IO template authoring package

Prompt version: 1.0.3
Schema version: 1
Human-reviewed: no

Questo pacchetto permette a un analista funzionale e a uno sviluppatore di trasformare manualmente un documento sorgente in un candidato YAML dichiarativo tramite Gemini Pro, ChatGPT Pro o ChatGPT Plus. La compliance attiva usa ChatGPT Plus; Gemini Pro è rinviato.

## Autorità

1. `schemas/template-v1.schema.json` è l'autorità strutturale; ogni campo deve contenere anche un messaggio `help` per formato ed esempio.
2. `normative-instructions.md` definisce il comportamento obbligatorio del modello.
3. `vocabulary-reference.md` riassume i soli vocabolari chiusi ammessi.
4. I wrapper provider descrivono soltanto come fornire gli artefatti.
5. `review-checklist.md` governa l'approvazione umana.
6. `compliance-report-template.md` limita le sole evidenze ammesse per le prove manuali.

In caso di conflitto prevalgono schema e istruzioni normative. Gli esempi sono illustrativi e non possono estendere lo schema.

## Flusso

1. Scegliere il wrapper del provider.
2. Allegare il documento sorgente autorizzato, lo schema, le istruzioni normative e il riferimento del vocabolario.
3. Incollare l'invocazione contenuta nel wrapper.
4. Salvare l'unico YAML restituito senza correggerlo manualmente in modo silenzioso.
5. Eseguire `npm run validate:template -- candidate.yaml`.
6. In caso di errore usare `correction-prompt.md` una sola volta con le sole diagnostiche sanificate.
7. Completare separatamente le due sezioni di `review-checklist.md`.

Il candidato rimane `review.status: pending`. Nessun output del modello viene pubblicato automaticamente e nessun documento viene caricato nell'applicazione READAI.IO.

## Privacy

Usare soltanto documenti per i quali l'organizzazione autorizza l'invio al provider scelto. Non inserire credenziali, segreti, dati di altri utenti o contenuto del reader non pertinente. Non archiviare nel repository documenti reali, conversazioni del provider o catene di ragionamento.
