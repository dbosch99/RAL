# RAL

Calcolatore del netto annuo da dipendente e da partita IVA Inarcassa, forfettaria e ordinaria.

Sito: https://dbosch99.github.io/RAL/

## Schede

La pagina si apre su "Dipendente". I due tab condividono il lordo. Il periodo da dipendente si conserva separatamente da quello della partita IVA ordinaria. I parametri nella barra laterale, la validazione, gli avvisi, le fonti e il CSV riguardano solo la scheda attiva. Le frecce orizzontali, Home e Fine consentono di cambiare scheda da tastiera. Sugli schermi piccoli, i parametri del profilo si espandono sotto al periodo.

La scheda "Dipendente" mostra la media su 12, 13 o 14 mensilità e il calendario degli accrediti. La scheda "Partita IVA" usa una media su 12 mesi e distingue i compensi dal totale in fattura. "Il calcolo completo" si apre su richiesta in entrambe le schede.

## Modello

Il calcolo presuppone un anno intero di lavoro a Riva del Garda (Trentino), senza altri redditi, premi di risultato o familiari a carico. Le attività sono alternative. Il periodo selezionato determina il profilo dipendente e gli scaglioni IRPEF per entrambe le alternative. I parametri previdenziali di Inarcassa restano quelli del modello 2026.

### Dipendente del settore elettrico

Il calcolo usa il CCNL Elettrico, livello BSS, con RAL costante su 14 mensilità. La quattordicesima di giugno esclude l'EDR di 10,33 €. La tredicesima è a dicembre. Il calendario ripartisce le detrazioni per giorni, separa le mensilità aggiuntive e riconcilia gli arrotondamenti sull'ultimo accredito. Il divisore selezionato per la media mensile lascia invariato il calendario.

- **2027**. Saldo provinciale precedente nullo. Si può simulare la riduzione under 30 sulla prima assunzione stabile nel settore privato nel 2026 o 2027. Il 30% dei primi 40.000 € è escluso dalla base IRPEF e resta rilevante per le soglie di detrazione e la deduzione provinciale. Si può simulare separatamente il 5% sulle tranche dei rinnovi BSS, se il reddito dipendente dell'anno precedente era entro 33.000 €. L'opzione è disattivata in origine.
- **2028**. IRPEF ordinaria e saldo provinciale calcolato sul 2027 a parità di RAL, tenendo conto delle scelte per il 2027.
- **A regime**. IRPEF e addizionale senza i benefici temporanei. Anno di riferimento 2029, scatti configurabili.

Il netto rappresenta la somma degli accrediti stimati. L'addizionale è quella trattenuta in busta da gennaio a novembre. La stima tiene separati il saldo e l'IRPEF dell'anno corrente. L'ulteriore detrazione può essere disattivata per rappresentare la rinuncia in busta paga. Gli eventuali recuperi in dichiarazione sono esclusi.

Le misure del 2027 sono ipotesi relative al [disegno di legge di bilancio al 25 dicembre 2026](https://documenti.camera.it/leg19/dossier/testi/ID0016d.htm), con le modifiche illustrate nel [dossier del Senato](https://www.senato.it/service/PDF/PDFServer/BGT/1533374.pdf#page=78). Il modello applica il 23% fino a 28.000 € di imponibile, il 33% fino a 55.000 € nel solo 2027 e fino a 50.000 € negli altri scenari, il 43% oltre il secondo limite. Applicabilità e cumulo sono da verificare. Per le soglie contributive e le annualità successive si mantengono le regole disponibili, senza indicizzazione. Altri riferimenti sono nel pannello "Metodo e ipotesi".

### Partita IVA Inarcassa

Nel forfettario il selettore del periodo e l'etichetta dell'anno sono nascosti. Anche il CSV omette il periodo. Oltre 100.000 € il modello passa all'ordinario e propone "2027" e "A regime". Al primo utilizzo si prende a riferimento il periodo da dipendente, associando il 2028 ad "A regime". Il cambio di periodo nella scheda della partita IVA lascia invariata la scelta da dipendente.

Le formule sono in `src/calculator.js`. Si ipotizzano compensi costanti anche nell'anno precedente. Per il 2027 e gli scenari successivi si usano le soglie proposte per le imposte sui redditi e la franchigia IVA.

- Fino a 85.000 € inclusi si applicano imposta sostitutiva e franchigia IVA.
- Oltre 85.000 € e fino a 100.000 € inclusi si mantiene l'imposta sostitutiva e si espone l'IVA in fattura.
- Oltre 100.000 € si applicano IRPEF ordinaria e IVA.

Il modello esclude l'anno di transizione e le relative soglie di uscita immediata. L'IVA al 22% è mostrata separatamente e non entra nel netto. Per scelta del simulatore, i costi professionali sono attivi solo oltre 85.000 €. Vanno inseriti al netto dell'IVA recuperabile. Nel regime ordinario, i costi deducibili possono essere diversi dalle spese effettive. Il campo vuoto assume deducibili tutte le spese. Per i contributi deducibili, zero indica nessun versamento dedotto e il campo vuoto usa i contributi annui stimati. La quota maternità/paternità di 65,50 € resta provvisoria.

La fascia di età e l'anzianità Inarcassa sono indipendenti dagli anni di attività fiscale. La riduzione richiede meno di 35 anni, primi cinque anni solari di iscrizione e reddito entro 49.907 €. La richiesta manuale non scavalca questi requisiti. Il modello non ripartisce l'anno del compimento dei 35 anni.

Il 21/10/2026 è la data di verifica dichiarata nel foglio. Non viene presentata come nuova verifica normativa indipendente. La corrispondenza alle formule non certifica requisiti fiscali, contributivi o il cedolino effettivo.

## Uso e sviluppo locale

Sito statico HTML/CSS/JavaScript, senza dipendenze da installare né compilazione.

Avviare un server HTTP nella cartella del progetto, ad esempio `python3 -m http.server 8765 --bind 127.0.0.1`, e aprire http://127.0.0.1:8765. I moduli JavaScript richiedono HTTP: non aprire index.html direttamente come file.

Con Node.js 20 o successivo, eseguire `node --test tests/*.test.js`. I test coprono l'isolamento tra le schede, le diverse opzioni del fondo, la destinazione del TFR, i regimi, le deduzioni, i massimali e il calendario. Le verifiche con il file Excel restano nella cartella di supporto locale.

## Pubblicazione

GitHub Pages dal ramo `main`, cartella `/ (root)`. `.nojekyll` abilita la pubblicazione statica senza elaborazione Jekyll. Non serve alcun segreto, backend o servizio esterno.

## Dati

Il calcolo avviene nel browser. A ogni ricarica la RAL riparte da 40.007,83 €. Le altre preferenze sono memorizzate in localStorage. Il pulsante di ripristino reimposta la scheda attiva, il suo periodo e il lordo condiviso. Le preferenze specifiche dell'altra scheda rimangono invariate. Nessun servizio di analisi è integrato. L'esportazione CSV è generata sul dispositivo. Il file Excel originale e i suoi dati personali non sono inclusi nel progetto.

Autore: Davide Boschetti.

## Icone e PWA

Le icone si trovano in `Icone/`, nei formati 16, 32, 180, 192 e 512 px. Sono collegate ai favicon, all'icona Apple, all'intestazione e alle anteprime Open Graph. `manifest.json` definisce l'installazione standalone. Il service worker conserva le risorse per l'uso offline e gestisce soltanto le cache con prefisso `ral-pwa-`, preservando le altre PWA su GitHub Pages.

Dopo modifiche a codice o risorse incrementare la versione CACHE in `service-worker.js`.

## Previdenza e importi elevati

La voce PENSIONE somma i versamenti previdenziali annui stimati, prima di spese e rivalutazioni. INPS comprende entrambe le quote con aliquota di computo iniziale del 33%. Il massimale INPS di 122.295 € per la prima iscrizione dal 1996 si applica al calcolo dell'IVS e del montante. Il fondo di integrazione salariale è separato.

Il profilo iniziale simula Laborfonds con l'1,21% personale, l'1,21% aziendale, 24 € per 14 mensilità a carico del datore, gli scatti BSS da 20,23 € per 14 mensilità dal 2028 e il 100% del TFR maturando, stimato al 6,91% della RAL. Il menu delle quote personali usa le opzioni di Laborfonds. Le due quote aziendali sono parametri della simulazione. Solo la quota personale viene trattenuta sul lordo. Il limite di deducibilità ordinario di 5.300 € comprende anche i contributi aziendali ed esclude il TFR. Si vedano il [CCNL Elettrico, articoli 40 e 46](https://gme.mercatoelettrico.org/portals/0/Documents/en-us/20261030_CCNL_Elettrico.pdf#page=143) e le [tabelle di Laborfonds](https://www.laborfonds.it/images/pdf/documenti-del-fondo/nota-informativa/IT_NotaInformativa.pdf#page=57).

Se si disattiva la previdenza complementare, la pensione include solo l'INPS. Il TFR è ancora accantonato, è indicato separatamente e non entra nel netto. L'esempio senza fondo esclude anche i versamenti e gli scatti al fondo, senza convertirli in retribuzione. Il simulatore non modifica le scelte contrattuali effettive.

Inarcassa somma il soggettivo e la quota dell'integrativo accreditata, inizialmente al 50%. Il massimale soggettivo è 147.300 € e il volume massimo pensionabile per l'integrativo è 193.600 €.

Il cursore va da 0 a 200.000 €. Il campo testuale accetta anche importi superiori.

Il service worker e le risorse con versione aggiornano le installazioni PWA esistenti. Le preferenze precedenti vengono migrate escludendo il lordo.
