<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-23 -->
# AI Markdown Viewer

AI Markdown Viewer è una web app stateless che trasforma file e testo Markdown generato dalle AI in una pagina di lettura pulita, installabile come PWA.

## Caratteristiche

- Visualizza `.md` e testo Markdown incollato in un layout leggibile da e-reader.
- Supporta tema chiaro/scuro e controllo della dimensione del carattere.
- Caricamento tramite file chooser, drag & drop e clipboard paste.
- Rendering di titoli, liste, tabelle, blocchi di codice e formule LaTeX di base.
- PWA installabile con service worker e manifest per offline caching.
- Integrazione WebLLM tramite service worker con verifica WebGPU reale.
- Riassunto in italiano del documento tramite azione esplicita nel menu.
- Condivisione nativa via Web Share API quando supportata.

## Usage

1. Esegui `npm install` e `npm run dev`.
2. Apri il browser su `http://localhost:5173`.
3. Usa i pulsanti `Apri file`, `Incolla` oppure trascina un file `.md` nella pagina.
4. Cambia tema e dimensione del carattere con i controlli in alto.
5. Per installare la PWA su Android, usa il prompt di Chrome o il menu "Aggiungi a schermata Home".
6. Su iOS, usa Safari e seleziona "Aggiungi a Home" per l’installazione.

## Stato del progetto

- Build: `npm run build` esegue correttamente.
- Test: suite unit, smoke test Chromium deterministico e verificatore GPU opt-in.
- Modello verificato: `Llama-3.2-3B-Instruct-q4f16_1-MLC` su WebGPU Intel.

## Installazione

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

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

Dal menu azioni è possibile avviare esplicitamente il riassunto del documento. Il caricamento WebLLM è lazy, mostra il progresso e non modifica il testo originale.

Per verificare separatamente WebGPU e il caricamento reale del modello:

```bash
npm run verify:webllm
```

Questo comando richiede un host Vulkan/WebGPU e accesso alla rete al primo avvio. Conserva la cache del browser in `.cache/webllm-profile`; non è parte della suite standard né della CI.

## Struttura del progetto

- `src/` → codice applicativo
- `src/ui/` → componenti dell'interfaccia reader-style
- `src/lib/` → parsing Markdown, normalizzazione e gestione preferenze
- `src/styles/` → stili globali, tema e stampa
- `public/` → asset PWA
- `src/sw.ts` → sorgente del service worker generato da Vite
- `tests/unit/` → unit test
- `tests/e2e/` → smoke test e probe browser
- `scripts/verify-webllm.mjs` → verifica GPU/modello opt-in

## Note

La PWA su iOS è installabile principalmente da Safari. Su Android, Chrome supporta l'installazione nativa se il manifest e il service worker sono corretti.
