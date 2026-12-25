# RAL

Calcolatore del netto annuo da dipendente e da partita IVA Inarcassa, forfettaria e ordinaria.

Sito: https://dbosch99.github.io/RAL/

## Modello

Il calcolo presuppone un anno intero di lavoro a Riva del Garda (Trentino), senza altri redditi, premi di risultato o familiari a carico. Le attività sono alternative. Il periodo selezionato modifica il profilo dipendente. Per confrontare gli scenari a condizioni costanti, la simulazione Inarcassa mantiene il modello del foglio "Confronto dipendente e partita IVA.xlsx" del 2026.

### Dipendente del settore elettrico

Il calcolo usa il CCNL Elettrico, livello BSS, con RAL costante su 14 mensilità. La quattordicesima di giugno esclude l'EDR di 10,33 €. La tredicesima è a dicembre. Il calendario ripartisce le detrazioni per giorni, separa le mensilità aggiuntive e riconcilia gli arrotondamenti sull'ultimo accredito. Il divisore selezionato per la media mensile lascia invariato il calendario.

- **2027**. Saldo provinciale precedente nullo. Si può simulare la riduzione under 30 sulla prima assunzione stabile nel settore privato nel 2026 o 2027. Il 30% dei primi 40.000 € è escluso dalla base IRPEF e resta rilevante per le soglie di detrazione e la deduzione provinciale. Si può simulare separatamente il 5% sulle tranche dei rinnovi BSS, se il reddito dipendente dell'anno precedente era entro 33.000 €. L'opzione è disattivata in origine.
- **2028**. IRPEF ordinaria e saldo provinciale calcolato sul 2027 a parità di RAL, tenendo conto delle scelte per il 2027.
- **A regime**. IRPEF e addizionale senza i benefici temporanei. Anno di riferimento 2029, scatti configurabili.

Il netto rappresenta la somma degli accrediti stimati. L'addizionale è quella trattenuta in busta da gennaio a novembre. La stima tiene separati il saldo e l'IRPEF dell'anno corrente. L'ulteriore detrazione può essere disattivata per rappresentare la rinuncia in busta paga. Gli eventuali recuperi in dichiarazione sono esclusi.

Le misure del 2027 sono ipotesi relative al [disegno di legge di bilancio al 25 dicembre 2026](https://documenti.camera.it/leg19/dossier/testi/ID0016d.htm), commi 25, 29 e 174. Applicabilità e cumulo sono da verificare. Per le soglie contributive e le annualità successive si mantengono le regole disponibili, senza indicizzazione. Altri riferimenti sono nel pannello "Metodo e ipotesi".

### Partita IVA Inarcassa

Le formule sono in `src/calculator.js`. Fino a 85.000 € inclusi si applica il forfettario, oltre il regime ordinario per un anno intero a regime. Non si simula l'anno di transizione. Non esiste un massimo applicativo del lordo. Nei contributi deducibili, zero significa nessun versamento dedotto; vuoto usa i contributi annui stimati. Nell'ordinario, i costi fiscalmente deducibili sono separati dalle spese effettive; vuoto assume deducibili tutte le spese. I costi vanno inseriti al netto dell'IVA recuperabile. L'IVA ipotizzata al 22% è mostrata separatamente e non riduce il netto. La quota maternità/paternità di 65,50 € resta provvisoria come nel modello.

La fascia di età e l'anzianità Inarcassa sono indipendenti dagli anni di attività fiscale. La riduzione richiede meno di 35 anni, primi cinque anni solari di iscrizione e reddito entro 49.907 €. La richiesta manuale non scavalca questi requisiti. Il modello non ripartisce l'anno del compimento dei 35 anni.

Il 21/10/2026 è la data di verifica dichiarata nel foglio. Non viene presentata come nuova verifica normativa indipendente. La corrispondenza alle formule non certifica requisiti fiscali, contributivi o il cedolino effettivo.

## Uso e sviluppo locale

Sito statico HTML/CSS/JavaScript, senza dipendenze da installare né compilazione.

Avviare un server HTTP nella cartella del progetto, ad esempio `python3 -m http.server 8765 --bind 127.0.0.1`, e aprire http://127.0.0.1:8765. I moduli JavaScript richiedono HTTP: non aprire index.html direttamente come file.

Per le verifiche: `node --test tests/*.test.js` con Node.js 20 o successivo. I test pubblici verificano regimi, deduzioni zero/vuote, età e anzianità, costi, massimali, bilanci e scala del grafico. Le verifiche con il file Excel sono conservate separatamente nella cartella di supporto locale; il relativo dataset non è pubblicato.

## Pubblicazione

GitHub Pages dal ramo `main`, cartella `/ (root)`. `.nojekyll` abilita la pubblicazione statica senza elaborazione Jekyll. Non serve alcun segreto, backend o servizio esterno.

## Dati

Il calcolo avviene nel browser. Le impostazioni sono memorizzate in localStorage e possono essere ripristinate all'esempio iniziale. Nessun servizio di analisi è integrato. L'esportazione CSV è generata sul dispositivo. Il file Excel originale e i suoi dati personali non sono inclusi nel progetto.

Autore: Davide Boschetti.

## Icone e PWA

Le icone si trovano in `Icone/`, nei formati 16, 32, 180, 192 e 512 px. Sono collegate ai favicon, all'icona Apple, all'intestazione e alle anteprime Open Graph. `manifest.json` definisce l'installazione standalone. Il service worker conserva le risorse per l'uso offline e gestisce soltanto le cache con prefisso `ral-pwa-`, preservando le altre PWA su GitHub Pages.

Dopo modifiche a codice o risorse incrementare la versione CACHE in `service-worker.js`.

## Previdenza e importi elevati

La voce PENSIONE somma i versamenti previdenziali annui stimati, prima di spese e rivalutazioni. INPS comprende entrambe le quote con aliquota di computo iniziale del 33%. Il massimale INPS di 122.295 € per la prima iscrizione dal 1996 si applica al calcolo dell'IVS e del montante. Il fondo di integrazione salariale è separato.

Laborfonds comprende la quota personale, la quota aziendale dell'1,21%, 24 € per 14 mensilità a carico del datore, gli scatti BSS da 20,23 € per 14 mensilità dal 2028 e il TFR conferito al 100%, stimato al 6,91%. Solo la quota personale viene trattenuta sul lordo. Il limite di deducibilità ordinario di 5.300 € comprende anche i contributi aziendali ed esclude il TFR. Si vedano il [CCNL Elettrico, articoli 40 e 46](https://gme.mercatoelettrico.org/portals/0/Documents/en-us/20261030_CCNL_Elettrico.pdf#page=143) e le [tabelle di Laborfonds](https://www.laborfonds.it/images/pdf/documenti-del-fondo/nota-informativa/IT_NotaInformativa.pdf#page=57).

Inarcassa somma il soggettivo e la quota dell'integrativo accreditata, inizialmente al 50%. Il massimale soggettivo è 147.300 € e il volume massimo pensionabile per l'integrativo è 193.600 €.

Il grafico in `src/chart.js` parte da zero, mostra i nomi degli assi e arriva a cinque volte il lordo inserito. Con lordo zero usa 50.000 €. Campionamento a dimensione limitata, soglie fiscali aggiunte e curve separate nel passaggio a ordinario. I netti negativi restano nelle tabelle. Lo slider ha un intervallo fisso da 0 a 200.000 €; il campo testuale non ha un massimo prefissato.

Il service worker e le risorse con versione aggiornano le installazioni PWA esistenti. I salvataggi precedenti vengono migrati conservando importi e aliquote; il vecchio requisito giovani viene convertito in fascia di età e anzianità compatibili con la simulazione precedente.
