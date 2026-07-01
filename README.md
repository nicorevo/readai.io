# AI Markdown Viewer

AI Markdown Viewer è una web app stateless che trasforma file e testo Markdown generato dalle AI in una pagina di lettura pulita, installabile come PWA.

## Caratteristiche

- Visualizza `.md` e testo Markdown incollato in un layout leggibile da e-reader.
- Supporta tema chiaro/scuro e controllo della dimensione del carattere.
- Caricamento tramite file chooser, drag & drop e clipboard paste.
- Rendering di titoli, liste, tabelle, blocchi di codice e formule LaTeX di base.
- PWA installabile con service worker e manifest per offline caching.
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
- Test: `npx vitest run` restituisce `10 test passati`.
- Sicurezza: `npm audit --production --audit-level=moderate` non riporta vulnerabilità.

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
npx vitest run
```

## Struttura del progetto

- `src/` → codice applicativo
- `src/ui/` → componenti dell'interfaccia reader-style
- `src/lib/` → parsing Markdown, normalizzazione e gestione preferenze
- `src/styles/` → stili globali, tema e stampa
- `public/` → asset PWA e service worker
- `tests/unit/` → unit test

## Note

La PWA su iOS è installabile principalmente da Safari. Su Android, Chrome supporta l'installazione nativa se il manifest e il service worker sono corretti.
