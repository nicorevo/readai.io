<!-- ai-generated: Codex | human-reviewed: no | date: 2026-08-06 -->
# AI Markdown Viewer

AI Markdown Viewer è una web app stateless che trasforma file e testo Markdown generato dalle AI in una pagina di lettura pulita, installabile come PWA.

## Caratteristiche

- Visualizza `.md` e testo Markdown incollato in un layout leggibile da e-reader.
- Supporta tema chiaro/scuro e controllo della dimensione del carattere.
- Caricamento tramite file chooser, drag & drop e clipboard paste.
- Rendering di titoli, liste, tabelle, blocchi di codice e formule LaTeX di base.
- PWA installabile con service worker e manifest per offline caching.
- Questionari guidati definiti da YAML e compilati deterministicamente in locale.
- Messaggi di aiuto per formato ed esempio direttamente su ogni domanda.
- Risposte multiple configurabili tramite campi `string-list` con aggiunta e rimozione di elementi.
- Riassunto del documento tramite LLM solo dopo la conferma del questionario o tramite azione esplicita nel menu.
- Condivisione nativa via Web Share API quando supportata.

## Usage

1. Esegui `npm install` e `npm run dev`.
2. Apri il browser su `http://localhost:5173`.
3. Usa i pulsanti `Apri file`, `Incolla` oppure trascina un file `.md` nella pagina.
4. Cambia tema e dimensione del carattere con i controlli in alto.
5. Per installare la PWA su Android, usa il prompt di Chrome o il menu "Aggiungi a schermata Home".
6. Su iOS, usa Safari e seleziona "Aggiungi a Home" per l’installazione.

## Questionari guidati

I questionari non vengono generati dinamicamente durante l'uso dell'applicazione. Ogni questionario è un template YAML versionato e incorporato nel bundle durante la build.

Nel percorso di compilazione guidata:

1. l'utente sceglie un template dall'elenco;
2. l'applicazione mostra le domande nell'ordine dichiarato dal YAML;
3. le validazioni, i campi obbligatori, i salti condizionali e le risposte multiple vengono applicati localmente;
4. l'utente rivede e conferma il Markdown prodotto;
5. solo dopo la conferma il testo può essere inviato al servizio LLM per il riassunto.

Il percorso delle domande non scarica né invoca un modello LLM. I campi mostrano un messaggio `help` con il formato atteso, per esempio una data ISO o un numero di telefono.

Per la procedura completa di creazione e integrazione di un questionario, inclusa la traccia E2E, consultare [docs/editing_workflow.md](docs/editing_workflow.md).

## Stato del progetto

- Build: `npm run build` esegue correttamente.
- Test: suite unit, smoke test Chromium deterministico e verificatore GPU opt-in.
- Modello verificato per il riassunto: `Llama-3.2-3B-Instruct-q4f16_1-MLC` su WebGPU Intel.

## Installazione

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

La build valida anche lo schema YAML e il generatore del comando di validazione template.

## Test

```bash
npm test -- --run
npm run test:e2e
```

La suite E2E costruisce e serve autonomamente l’output di produzione, disabilita la GPU
e verifica una sola registrazione del service worker, risposta `webGpu: false` e assenza
di errori runtime. Il worker è pubblicato all’URL stabile `/sw.js`; alias temporanei dei
precedenti URL hashed consentono ai profili esistenti di migrare. La suite verifica
inoltre l’aggiornamento tra due build e da una shell legacy sulla stessa origine, il
fallback offline e la conservazione delle cache estranee, senza `Unregister` o
cancellazione dello storage.

Dal menu azioni è possibile avviare esplicitamente il riassunto del documento. Il caricamento WebLLM è lazy, mostra il progresso e non modifica il testo originale. Nella compilazione guidata, il riassunto viene avviato automaticamente soltanto dopo la conferma del documento.

### Aggiungere un template

I template di esempio e il relativo contratto si trovano in:

- `schemas/template-v1.schema.json` → schema strutturale;
- `prompts/template-authoring/v1/` → prompt, vocabolario ed esempi;
- `src/lib/templates/productionTemplateDefinitions.ts` → registro dei template disponibili in produzione.

Per validare un candidato YAML:

```bash
npm run validate:template -- path/al/template.yaml
```

Il candidato deve essere revisionato e marcato `review.status: approved` prima di essere registrato in produzione. Dopo l'integrazione, aggiungere test per schema, runner, UI e riassunto, quindi eseguire la suite unit, la build e gli E2E.

Per verificare separatamente WebGPU e il caricamento reale del modello:

```bash
npm run verify:webllm
```

Questo comando richiede un host Vulkan/WebGPU e accesso alla rete al primo avvio. Conserva la cache del browser in `.cache/webllm-profile`; non è parte della suite standard né della CI.

## Struttura del progetto

- `src/` → codice applicativo
- `src/ui/` → componenti dell'interfaccia reader-style
- `src/lib/` → parsing Markdown, normalizzazione e gestione preferenze
- `src/lib/template-runtime/` → schema, validazione, runner e compilatore dei template YAML
- `src/lib/templates/` → template registrati e registry di produzione
- `prompts/template-authoring/v1/` → materiale per generare nuovi template con un AI
- `schemas/template-v1.schema.json` → contratto YAML versionato
- `docs/editing_workflow.md` → workflow operativo e checklist E2E per nuovi questionari
- `src/styles/` → stili globali, tema e stampa
- `public/` → asset PWA
- `src/sw.ts` → sorgente del service worker generato da Vite
- `tests/unit/` → unit test
- `tests/e2e/` → smoke test e probe browser
- `scripts/verify-webllm.mjs` → verifica GPU/modello opt-in

## Note

La PWA su iOS è installabile principalmente da Safari. Su Android, Chrome supporta l'installazione nativa se il manifest e il service worker sono corretti.
