# TrackIQ · costo variabile per analisi

Il motore predefinito usa MediaPipe, OpenCV, FFmpeg e regole locali. Il costo di API AI a pagamento è **zero**. Il server esegue il lavoro di misura. Il dispositivo riproduce gli avatar e calcola il percorso del Coach a partire dai dati ricevuti. Non ci sono chiamate al server per ruotare il modello, cambiare l’opacità o rivedere il gesto.

TrackIQ Local usa zero crediti AI e gira sul computer. Le cifre qui sotto sono un riferimento storico per chi vuole stimare un eventuale servizio cloud, espresso in dollari. Le misurazioni del benchmark locale dipendono dall’hardware e dalla clip.

## Stima economica

La tabella applica prezzi pubblici in USD ai tempi rilevati sulla macchina di sviluppo. È una simulazione del costo marginale dell’endpoint di analisi. Non è una fattura, una previsione dell’intero servizio o una misura su un’istanza Cloud Run.

| Video e trattamento | Prove | Tempo medio locale | USD per analisi | USD per 1.000 | USD per 10.000 |
|---|---:|---:|---:|---:|---:|
| MP4 compatibile, circa 6 s | 4 | 5,02 s | 0,000281 | 0,28 | 2,81 |
| Conversione, circa 6 s | 4 | 8,25 s | 0,000782 | 0,78 | 7,82 |
| MP4 compatibile, 30 s | 2 | 11,54 s | 0,000639 | 0,64 | 6,39 |
| Conversione, circa 30 s | 1 | 19,72 s | 0,002762 | 2,76 | 27,62 |
| Ricalcolo locale da misure disponibili | — | Nessun invio | 0 | 0 | 0 |

Con 10.000 clip brevi di cui l’80% compatibili e il 20% da convertire, la stima è **3,81 USD** prima delle franchigie. Il solo traffico di risposta per il campione lungo convertito costa circa 0,00172 USD per analisi. Riutilizzare l’originale compatibile è particolarmente utile per le clip grandi.

### Ipotesi di prezzo

- [Google Cloud Run, tariffe per richiesta](https://cloud.google.com/run/pricing), regione di fascia 1, istanze minime zero e una richiesta alla volta per istanza. Due vCPU a 0,000024 USD al secondo ciascuna e 2 GiB di memoria a 0,0000025 USD per GiB al secondo. Richieste a 0,40 USD per milione.
- [Google Cloud, trasferimento verso l’Europa](https://cloud.google.com/vpc/network-pricing), 0,12 USD per GiB nello scaglione iniziale a pagamento. Si conta la risposta, incluso l’eventuale MP4 convertito. Il caricamento in ingresso è considerato gratuito.
- Formula implementata in `src/cost.js`. Si arrotondano i secondi server al decimo superiore, si moltiplica per 0,000053 USD e si aggiungono 0,0000004 USD per la richiesta più 0,12 USD per ogni 1.073.741.824 byte restituiti. La media è calcolata sui costi delle singole richieste.
- Le cifre escludono le franchigie gratuite e gli sconti. Escludono anche avvio della piattaforma, latenza di invio della risposta, traffico delle risorse statiche e delle demo, archiviazione cloud, monitoraggio, manutenzione, commissioni, imposte e servizi AI esterni. Il server in esecuzione su una macchina a canone fisso ha costi diversi. La prova non include un acquisto o un’attivazione cloud.
- Il costo di un servizio multimodale opzionale dipende dal modello e dal contratto. Va aggiunto separatamente. La modalità esterna richiede la conversione prima dell’invio. Prima di fissare un prezzo commerciale, misurare il servizio distribuito con connessioni e file rappresentativi e includere eventuali costi fissi divisi per le analisi mensili.

## Risultati dei test

Le quattro richieste consecutive per ciascuna modalità usano le tre clip demo da 5,8 a 6,4 secondi, ripetendo la prima per osservare il processo già avviato. La prima richiesta include l’avvio di Python. Il benchmark contatta l’API direttamente, senza il riuso dei dati nel browser. I tempi comprendono una connessione locale. La prova da 30 s usa una ripetizione del filmato di corsa, per misurare il carico di elaborazione. Il campione è piccolo e non copre la varietà dei video reali.

| File | Versione precedente | Nuova versione MP4 | Risposta precedente | Risposta MP4 | Server MP4 | Server con conversione | Risposta con conversione |
|---|---:|---:|---:|---:|---:|---:|---:|
| sprint.mp4 | 9,176 s | 6,650 s | 4.320.951 B | 112.020 B | 6.633 ms | 8.894 ms | 3.308.097 B |
| start.mp4 | 8,176 s | 4,015 s | 2.420.997 B | 108.202 B | 4.001 ms | 6.830 ms | 1.880.425 B |
| jump.mp4 | 11,824 s | 5,113 s | 5.006.402 B | 121.834 B | 5.098 ms | 10.028 ms | 3.830.124 B |
| sprint.mp4, ripetizione | 8,605 s | 4,284 s | 4.320.951 B | 112.020 B | 4.269 ms | 7.096 ms | 3.308.097 B |

Per questi MP4 il tempo medio passa da 9,45 a 5,02 secondi, con una riduzione del 46,9%. I dati medi di risposta passano da 4.017.325 a 113.519 byte, con una riduzione del 97,2%. Il video deve ancora essere inviato la prima volta. Su rete mobile il tempo di upload può superare quello di analisi.

Per le due prove MP4 da 30 secondi sono stati misurati 13.430 e 9.603 ms server con 208.539 e 208.537 byte di risposta. La conversione del campione a frequenza variabile ha richiesto 19.642 ms e 15.367.431 byte. Una clip effettiva con bitrate o visibilità diversi può avere valori molto differenti.

## Come verificare

Con il server in esecuzione e curl installato, eseguire i comandi seguenti. Per un avvio a freddo aspettare almeno 90 secondi dall’ultima analisi oppure riavviare il server. Il secondo comando forza la conversione tramite il tipo MIME del file. Il terzo accetta una o più clip personali.

```sh
npm run benchmark
npm run benchmark -- --convert
npm run benchmark -- /percorso/video.mp4
```

Nell’app aprire **Report tecnico → Metriche**. Le demo consentono di simulare entrambe le modalità usando le prove a processo avviato. Nei caricamenti il calcolo usa il tempo effettivo misurato dal server, dall’inizio della gestione della richiesta fino alla preparazione della risposta, e i byte effettivamente ricevuti dal browser. Il numero di analisi mensili è modificabile.
