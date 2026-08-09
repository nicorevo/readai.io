<!-- ai-generated: Codex | human-reviewed: no | date: 2026-08-06 -->
---
title: "Editing workflow: creazione e integrazione di un nuovo questionario"
status: draft
purpose: "Feature description e traccia per il test end-to-end"
schemaVersion: 1
---

# Editing workflow

Questo documento descrive il flusso completo per aggiungere un nuovo questionario dichiarativo a READAI.IO. È anche la traccia del test end-to-end: ogni fase produce un risultato verificabile.

## 1. Risultato atteso

Al termine del workflow:

- lo sviluppatore dispone di un file YAML versionato e approvato;
- l'applicazione propone il nuovo questionario nell'elenco dei template;
- le domande, l'ordine, i salti e le validazioni sono eseguiti localmente e deterministicamente;
- nessuna risposta del questionario viene inviata a un LLM;
- dopo la conferma del documento, il testo generato viene inviato al servizio LLM di riassunto e il riassunto viene mostrato nel viewer;
- il comportamento è coperto da test automatici e da una prova manuale browser.

Il file YAML è una configurazione applicativa, non un documento caricato dinamicamente dall'utente finale. Per modificarlo occorre eseguire una modifica del codice, validarla e pubblicarla con la normale pipeline.

## 2. Prerequisiti e ruoli

Servono:

1. un documento sorgente o una descrizione funzionale autorizzata;
2. accesso al repository READAI.IO;
3. un provider AI autorizzato per generare il candidato YAML;
4. uno sviluppatore che integri il candidato nell'applicazione;
5. un revisore funzionale e un revisore tecnico.

Non inserire nei prompt dati personali, credenziali, segreti o contenuti non autorizzati. Il provider può essere usato per progettare il YAML, ma non è parte del runtime del questionario.

## 3. Progettazione funzionale del questionario

Prima di aprire il prompt, lo sviluppatore raccoglie:

- obiettivo del documento finale;
- destinatari e lingua;
- elenco delle informazioni necessarie;
- ordine desiderato delle domande;
- campi obbligatori e facoltativi;
- formato atteso per ogni valore;
- esempi validi e non validi;
- eventuali domande condizionali;
- eventuali risposte multiple ordinate, rappresentate come `string-list`;
- blocchi del documento finale che useranno ciascun campo.

Ogni campo deve avere una domanda comprensibile e un messaggio `help` visibile all'utente. Il messaggio deve spiegare cosa inserire e, quando rilevante, il formato. Esempi:

```yaml
help: Inserisci il numero nel formato +39 333 1234567.
help: Inserisci la data nel formato AAAA-MM-GG, ad esempio 2026-08-06.
help: Aggiungi ogni partecipante come elemento separato oppure salta il campo.
```

## 4. Generazione del candidato YAML con un AI

Lo sviluppatore apre il wrapper del provider contenuto in `prompts/template-authoring/v1/` e fornisce all'AI, nello stesso contesto:

1. il documento sorgente autorizzato;
2. `schemas/template-v1.schema.json`;
3. `prompts/template-authoring/v1/normative-instructions.md`;
4. `prompts/template-authoring/v1/vocabulary-reference.md`;
5. il wrapper e l'invocazione del provider scelto.

La richiesta all'AI deve specificare almeno:

- restituisci un solo file YAML;
- non inventare campi o vocabolari fuori dallo schema;
- aggiungi `help` a ogni campo;
- indica formato ed esempio nei messaggi `help` quando il tipo lo richiede;
- usa `required`, `validation`, `rules` e `output` in modo deterministico;
- usa `string-list` per una risposta composta da più elementi;
- non inserire codice, spiegazioni o catene di ragionamento fuori dal blocco YAML.

L'output viene salvato senza correzioni silenziose come candidato, per esempio:

```text
prompts/template-authoring/v1/examples/04-new-questionnaire/template.yaml
```

Il nome della directory deve essere stabile, in minuscolo, con parole separate da trattini. L'`template.id` YAML deve coincidere con l'identificativo scelto per la directory e non deve duplicare un template già registrato.

## 5. Validazione del candidato

Dalla root del repository eseguire:

```bash
npm run validate:template -- prompts/template-authoring/v1/examples/04-new-questionnaire/template.yaml
```

Il comando deve terminare con esito positivo. In caso di errore:

1. leggere il codice, il path e la diagnostica;
2. usare una sola volta `prompts/template-authoring/v1/correction-prompt.md`, passando solo le diagnostiche sanificate;
3. sostituire il candidato con il nuovo YAML restituito;
4. ripetere la validazione.

La validazione deve verificare almeno:

- schema e tipi dei campi;
- `help` presente e non vuoto;
- id univoci;
- riferimenti validi nelle regole e nell'output;
- limiti coerenti (`min` non superiore a `max`);
- condizioni compatibili con il tipo del campo;
- campi obbligatori effettivamente presenti nell'output;
- `review.status` ancora `pending` fino alla revisione umana.

## 6. Revisione e approvazione del YAML

Il revisore funzionale verifica che domande, ordine, obbligatorietà, messaggi `help`, esempi, condizioni e output rappresentino il requisito. Il revisore tecnico verifica schema, validazioni, riferimenti e assenza di dipendenze LLM nel percorso del questionario.

Solo dopo l'approvazione si aggiornano nel YAML:

```yaml
review:
  status: approved
  functionalReviewedAt: 2026-08-06T12:00:00Z
  developerReviewedAt: 2026-08-06T12:00:00Z
  uncertainties: []
```

Un template con `review.status` diverso da `approved`, date mancanti o incertezze non vuote non può entrare nel registro dei template di produzione.

## 7. Inserimento nel codice applicativo

Il YAML approvato viene mantenuto nel repository sotto `prompts/template-authoring/v1/examples/<slug>/template.yaml`. L'integrazione segue questi passi:

1. creare la directory e aggiungere `template.yaml`;
2. importare il file con il loader Vite:

   ```ts
   import newQuestionnaireTemplate from "../../../prompts/template-authoring/v1/examples/04-new-questionnaire/template.yaml?validated-template";
   ```

3. aggiungere l'import e il template all'array `productionTemplateDefinitions` in `src/lib/templates/productionTemplateDefinitions.ts`;
4. verificare che il titolo mostrato sia comprensibile e che l'id sia univoco;
5. non aggiungere adapter semantici o chiamate WebLLM per le domande;
6. usare il runner esistente: schema validato, reducer deterministico, runtime di validazione e compilatore Markdown.

Il plugin Vite compila il YAML in un payload validato durante il build. Il parser/schema non deve finire nel browser: il bundle deve contenere il modello già materializzato.

## 8. Test-first e implementazione

Prima del codice applicativo aggiungere o aggiornare i test:

1. **Schema e caricamento**: il nuovo YAML è accettato e i casi invalidi vengono rifiutati;
2. **Runner**: l'ordine delle domande, i salti condizionali, i campi obbligatori, le date/numeri e le liste producono sempre lo stesso risultato;
3. **UI**: il template compare nel selettore, ogni domanda mostra `question` e `help`, e `string-list` consente aggiunta/rimozione e mantiene l'ordine;
4. **Percorso deterministico**: aprendo il questionario non viene scaricato né invocato WebLLM;
5. **Riassunto**: solo dopo la conferma finale il Markdown viene passato al servizio di riassunto e il risultato appare nel viewer;
6. **Regressione**: i template esistenti continuano a funzionare.

Eseguire quindi:

```bash
npm test -- --run
npm run build
npm run test:e2e
```

## 9. Traccia del test end-to-end manuale

Usare un browser reale e registrare evidenze, screenshot e console.

### Preparazione

1. avviare `npm run dev` oppure usare il build di produzione con `npm run preview`;
2. aprire READAI.IO;
3. aprire il menu azioni e scegliere **Compilazione guidata**;
4. verificare che il nuovo titolo compaia nel selettore.

### Compilazione

1. selezionare il nuovo questionario;
2. verificare che lo stato indichi **Compilazione locale**;
3. verificare che non venga richiesto WebGPU e che non parta il download di un modello;
4. per ogni domanda controllare titolo, messaggio `help`, controllo HTML e pulsanti;
5. inserire un valore non valido e verificare il messaggio di errore deterministico;
6. correggere il valore e proseguire;
7. saltare un campo facoltativo e verificare che il documento non contenga il relativo blocco;
8. se presente una regola condizionale, verificare sia il ramo visibile sia quello nascosto;
9. per ogni `string-list`, aggiungere almeno due elementi, rimuoverne uno e verificare ordine, etichette accessibili e assenza di overflow mobile;
10. usare **Indietro** e verificare che la risposta precedente sia recuperabile senza duplicazioni;
11. arrivare alla revisione e verificare il Markdown prodotto.

### Conferma e riassunto

1. confermare il documento;
2. verificare che il contenuto venga mostrato nel viewer;
3. verificare che parta una sola richiesta di riassunto LLM dopo la conferma;
4. verificare che il riassunto venga visualizzato senza alterare il documento originale;
5. annullare un secondo questionario e verificare che nessun riassunto venga richiesto.

### Responsive e accessibilità

Ripetere almeno il caso con un campo `string-list` a viewport 375, 768 e 1280 px. Verificare:

- nessuno scroll orizzontale indesiderato;
- controlli utilizzabili con touch;
- focus visibile;
- etichette `Elemento N` e `Rimuovi elemento N`;
- messaggi di stato annunciati con `aria-live` quando applicabile;
- nessun errore nella console.

## 10. Criteri di accettazione della feature

Il nuovo questionario è pronto solo se tutti i punti sono veri:

- il YAML è validato, approvato e versionato;
- il template appare nel selettore dell'applicazione;
- il percorso domande è deterministico e non usa LLM;
- i messaggi `help` spiegano il formato dei campi;
- le regole condizionali e le risposte multiple funzionano;
- il Markdown finale è compilato correttamente;
- il riassunto LLM parte soltanto dopo la conferma;
- test unitari, build, E2E automatico e prova browser manuale sono verdi;
- le evidenze del test sono archiviate insieme alla modifica.

## 11. Manutenzione e modifica di un questionario esistente

Una modifica a domande, tipo, validazione, regole o output richiede lo stesso flusso: aggiornare il candidato YAML, rieseguire validazione e revisione, aggiornare i test e ripetere l'E2E. Incrementare `template.version` quando cambia il contratto del questionario o il significato del documento prodotto.
