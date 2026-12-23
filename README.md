# TrackIQ Local

Edizione offline di TrackIQ per l’analisi video e audio di 23 discipline dell’atletica leggera. Include selezione dell’atleta, avatar 3D, fantasma, Coach, annotazioni, report PDF e confronto delle prove. L’analisi avviene sulla CPU del computer e consuma zero crediti AI. In questa edizione tutte le analisi sono gratuite.

[Scarica la versione Android e consulta la guida per il telefono](android/README.md)

## Requisiti tecnici

- **Sistema operativo:** Windows 10/11, macOS o Linux a 64 bit. Su Linux servono le librerie condivise richieste da OpenCV e MediaPipe.
- **Processore:** CPU x86-64 o ARM64 compatibile con Python 3.12. La posa viene stimata sulla CPU, senza GPU dedicata.
- **Memoria:** almeno 8 GB di RAM consigliati. L’elaborazione video, soprattutto ad alta risoluzione, può richiedere più memoria.
- **Spazio:** circa 2 GB liberi per dipendenze, ambiente Python e modello, oltre allo spazio per i video. L’installazione effettiva varia in base al sistema.
- **Software:** Node.js 24 con npm, Python 3.12, FFmpeg e FFprobe con supporto H.264/AAC, e curl. I comandi devono essere disponibili nel PATH.
- **Browser:** versione recente di Chrome, Edge, Firefox o Safari. WebGL2 permette la visualizzazione 3D completa. Senza WebGL2 è disponibile una visualizzazione Canvas semplificata.
- **Rete:** serve una connessione durante la prima installazione per scaricare i pacchetti e il modello da circa 9 MB. Dopo il setup, l’applicazione funziona in locale senza rete.

Il server accetta una sola analisi alla volta e video fino a 30 secondi e 100 MB. Per una ripresa fluida usa preferibilmente un computer con CPU moderna e chiudi programmi pesanti durante l’analisi.

## Installazione

Installa i requisiti elencati sopra e assicurati che i comandi siano disponibili nel PATH. Il setup richiede Internet per scaricare dipendenze e modello.

```sh
npm run setup
npm start
```

Apri **http://127.0.0.1:3031**. Dal secondo avvio basta `npm start`, anche offline. Mantieni aperto il terminale durante l’uso. Puoi cambiare porta con `PORT`. Lo storico del browser è associato all’indirizzo e alla porta usati.

Il setup crea un ambiente Python in `.venv`, scarica il modello [MediaPipe Pose Landmarker Full](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task) di circa 9 MB con verifica SHA-256 e compila il frontend. Il secondo passaggio di tracciamento usa il modello di posa incluso in MediaPipe. Su Linux MediaPipe richiede le librerie di sistema usate da OpenCV. Per puntare a un ambiente Python già predisposto è possibile impostare `PYTHON` con il percorso dell’interprete.

Con l’app avviata, `npm test` controlla player, caricamenti, tracciamento, 3D, storico, PDF e confronto. I test del browser usano Chromium. Per specificarne il percorso imposta `CHROMIUM`. Su Linux, il test multipersona è disponibile con `.venv/bin/python tracking_test.py`.

## Prova guidata

1. Scegli la demo **Salto in lungo**. Apri **Atleta 3D** per ruotare il tuo avatar arancione e il riferimento verde acqua. Trascina orizzontalmente i modelli.
2. Scegli **Fantasma**. Regola l’opacità oppure premi **Separa** per affiancare il video al riferimento. Usa **Sovrapponi** per riallinearli. Lo zoom ingrandisce il video e l’eventuale fantasma sovrapposto nella stessa proporzione.
3. Nel **Coach** premi **Inizia percorso**, poi **Continua** per arrivare al prossimo checkpoint. La sequenza include le quattro fasi e i tuoi marker. Più eventi sullo stesso fotogramma producono una sola sosta. **Pause attive** alterna la riproduzione guidata e quella libera.
4. **Tecnica** confronta gli angoli dei due modelli al tempo indicato. **Rivedi** porta al fotogramma della correzione, che può cadere dopo l’inizio della fase. **Esercizi** propone un lavoro per fase e livello. Le spunte valgono per la sessione. **Ritmo** consente di riascoltare una fase partendo dai picchi audio.
5. In **Video** traccia una linea tra due punti di un arto oppure un angolo vicino ai punti di ginocchio, anca o gomito. Se l’app trova una corrispondenza, controlla il lato proposto e premi **Applica al 3D**. Con più disegni compatibili usa il selettore. **Scollega dal 3D** rimuove un’associazione. I ritocchi agiscono sull’avatar, sul fantasma e sugli angoli 3D del Coach. Le metriche automatiche e i punteggi usano i punti originali.
6. In **Report → Metriche** consulta il costo di elaborazione oppure cambia disciplina o livello usando le misure già estratte. Per le demo il simulatore permette di valutare i due percorsi, con e senza conversione.

## Ripetere e misurare un gesto

Sulla forma d’onda vai al primo fotogramma del gesto e premi **A · Inizio**. Avanza con le frecce fino al fotogramma finale e premi **B · Fine**. Con **Loop** la riproduzione torna ad A ogni volta che raggiunge B. Le pause del Coach e il loop si escludono a vicenda. Per uscire dal loop puoi anche spostarti fuori dall’intervallo. Quando la forma d’onda ha il focus, Inizio e Fine portano al primo e all’ultimo fotogramma.

**Salva** conserva l’intervallo nello storico. Il PDF riporta la durata e il numero di fotogrammi trascorsi fra A e B. La precisione dipende dagli FPS stimati e dalla selezione manuale, soprattutto nei filmati a frequenza variabile. Per esempio, a 25 FPS ogni passo fra fotogrammi vale 40 ms.

## Utilizzo

- Per la prima prova, seleziona un suggerimento o una fase e osserva il fotogramma. Le frecce sinistra e destra avanzano di un frame. Lo zoom cicla fra 1×, 1,5×, 2× e 3×. Trascina il fotogramma ingrandito per spostarlo.
- La barra strumenti permette di disegnare linee, angoli con vertice nel secondo punto, verticali e traiettorie di cinque punti. I riferimenti sono fissi sul video. La posa segue l’atleta. Usa la freccia curva per annullare.
- La bandierina aggiunge marker temporali. Per le analisi locali puoi anche riallineare l’inizio delle fasi al fotogramma corrente, in ordine cronologico. I punteggi vengono ricalcolati. Se i marker sono molto vicini compaiono i numeri delle fasi, nello stesso ordine del report.
- In Metriche, apri Misure manuali per il riferimento in metri. La prima linea definisce la scala delle successive. Usa una camera fissa perpendicolare al piano del gesto. Il metodo non corregge prospettiva o distorsione ottica.
- Salva conserva la clip riproducibile, le annotazioni e il report nel browser. In **Storico** puoi cercare per disciplina, livello, nome del file o marker. In **Confronto** puoi allineare i video a una fase a scelta. La differenza di punteggio appare solo per la stessa disciplina. La riproduzione si ferma alla fine della clip più breve.
- In **Nuova analisi** seleziona il video e attendi l’anteprima. Tocca il busto e regola il riquadro per coprire la figura. Per riprese con pubblico, cambi di direzione o incroci usa il cursore temporale e indica la stessa persona prima e dopo il passaggio. Puoi registrare fino a 20 punti. In assenza di selezione l’app sceglie la traiettoria più attiva.
- Il rilevatore cerca più persone a intervalli di circa 135 ms. Associa le pose in base a spostamento, dimensione del busto e colore locale. Un secondo passaggio segue un ritaglio mobile. La percentuale nel report indica la quota di campioni con posa, non la probabilità di aver trovato la persona giusta. Se la selezione è errata puoi correggerla dal report. Una selezione diversa avvia una nuova elaborazione locale.

## Privacy e salvataggio

Il server ascolta su 127.0.0.1. Video, audio e misure rimangono sul computer. I file temporanei vengono rimossi quando si conclude l’analisi. Se salvi un’analisi, il browser conserva video, annotazioni e report in IndexedDB. Puoi rimuoverli dallo Storico. L’uso di browser, profili o porte diversi crea archivi separati.

## Metodo e limiti

Per le 23 discipline, src/sports.js definisce le fasi, le osservazioni e gli esercizi. Il profilo scelto modifica l’interpretazione e gli esercizi. Il livello indica come dosarli. I punteggi non sono percentili per età o livello.

Per gli MP4 compatibili il browser usa l’originale. Il server controlla formato, codec H.264 con yuv420p, audio AAC se presente, tempi, frequenza costante, pixel quadrati, lato massimo di 1920 pixel e assenza di rotazione. Le altre clip vengono normalizzate a frequenza costante, fino a 120 fps, e a un lato massimo di 1280 pixel. Il player si riferisce ai fotogrammi della versione riprodotta. Il motore conserva fino a 360 campioni di posa, in genere circa 24 al secondo, e calcola l’inviluppo RMS dell’audio ogni 10 ms. I picchi sono massimi locali sopra il rumore. Il GCT usa intervalli consecutivi con la caviglia vicina al livello del terreno stimato. La risoluzione temporale indicata è il passo di campionamento, non un intervallo di confidenza. La cadenza combinata richiede almeno tre contatti riconosciuti vicino a picchi acustici.

Le fasi di corsa partono da frazioni dell’intervallo visibile. Per i salti e gli ostacoli si considera l’altezza del bacino, per i lanci la posizione del polso. Conferma sempre i tempi sulla timeline. Nel lungo e negli ostacoli il motore cerca un massimo locale del bacino con salita e discesa su entrambi i lati. Se manca un candidato, propone tempi approssimativi in base alla durata. Le metriche del report usano le proiezioni 2D di una sola persona. Un cambio di soggetto, la prospettiva, un montaggio, un replay o un suono estraneo possono falsare i risultati. Il sistema non riconosce in modo affidabile attrezzi, barriere, comandi vocali o testimoni. Gli angoli di lancio, i tempi di scambio e le distanze richiedono verifica manuale. Un trattino segnala dati insufficienti.

Il punteggio è orientativo. In src/analysis.js ciascuna fase usa un indicatore con riferimenti euristici, come l’escursione del ginocchio, l’inclinazione, la distanza orizzontale piede-anca rispetto alla lunghezza del busto o la variabilità fra i picchi. Le proposte seguono gli scostamenti maggiori, fino a tre. Il totale è la media delle fasi misurabili. La validazione con un tecnico resta necessaria.

### Ricostruzione e Coach

MediaPipe restituisce 15 punti per campione, con posizione sul fotogramma, visibilità e coordinate 3D stimate rispetto al bacino. Il browser attenua il rumore temporale, gestisce brevi lacune, applica gli spostamenti dei disegni per circa 160 ms per lato e ricostruisce un corpo articolato a lunghezze normalizzate. I vecchi dati senza profondità usano una proiezione piana. Se manca una posa utilizzabile l’app nasconde l’avatar. La versione 3D viene caricata su richiesta. Su browser senza WebGL2 è disponibile una proiezione semplificata con Canvas.

In 3D il movimento è centrato sul bacino e il sollevamento del corpo nei salti brevi segue un arco illustrativo. La posizione sul filmato è ancorata alle coordinate dell’immagine. Il riferimento del fantasma deriva dagli stessi punti, con modifiche delle direzioni dei segmenti in base alla disciplina e al tempo delle fasi. È un confronto didattico, senza calibrazione individuale, simulazione delle forze o validazione biomeccanica. Da una singola camera profondità, angoli e lato possono essere incerti. Per una verifica reale occorrono una ripresa adeguata e l’interpretazione del tecnico.

Il Coach è un percorso guidato a regole. Utilizza le correzioni dell’analisi, le misure al checkpoint, il profilo tecnico, gli esercizi e il ritmo del video. La disponibilità degli angoli dipende dalla qualità dei punti. Un angolo ricostruito nello spazio può differire da quello misurato nel piano del video. Punteggi, suggerimenti e animazioni non rappresentano una previsione di prestazione.

### Prestazioni e costi

Il browser verifica i punti selezionati e l’impronta SHA-256 del file rispetto alla clip corrente e all’archivio locale. Quando trova un’analisi compatibile, riutilizza le misure e non consuma un’altra analisi. Per ricalcolare un report usa **Metriche → Cambia disciplina o livello**. Il server estrae audio e posa in parallelo e riutilizza l’interprete Python per 90 secondi di inattività, reinizializzando il tracciamento per ogni clip. Per la stima dei costi, le tariffe e il benchmark vedi [COSTI.md](COSTI.md).

## API

POST /api/analyze riceve multipart/form-data con video, event, level e anchors opzionale in JSON. Ogni punto contiene t in secondi, x e y normalizzati e size come frazione dell’altezza del fotogramma. Il limite è una clip da 0,4 a 30 secondi e 100 MB. Il server gestisce un’analisi per volta.

La risposta binaria usa quattro byte iniziali con la lunghezza JSON in formato UInt32 big-endian, seguiti dai metadati e, quando necessario, dal video transcodificato. L’app usa lo stesso file originale se il formato è compatibile. Le richieste al servizio devono avere un’origine locale.

## Demo

Gli scenari illustrano 100 m, partenza sui 60 m e salto in lungo. Le categorie sono contesti di esercitazione. I punteggi e i dati dimostrativi sono esempi e l’audio è ricostruito. Le pose sono stime estratte dai video. Per la demo del lungo è stata delimitata manualmente l’area in cui seguire l’atleta per ridurre le interferenze del pubblico. Nei caricamenti il tracciamento usa le indicazioni dell’utente o la selezione automatica.

Video adattati secondo la [licenza Pexels](https://www.pexels.com/license/). Le persone riprese non sono affiliate al prodotto.

- KoolShooters, [partenza](https://www.pexels.com/video/back-view-footage-of-a-man-running-on-a-field-8533161/) e [corsa](https://www.pexels.com/video/a-man-running-8533445/)
- Yaroslav Shuraev, [accelerazione](https://www.pexels.com/video/two-women-are-running-on-a-track-8691728/)
- Monu Ahire, [salto in lungo](https://www.pexels.com/video/people-watching-long-jump-on-beach-14212558/)
