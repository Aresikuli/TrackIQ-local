# TrackIQ Local per Android

Scarica [TrackIQ-local.apk](https://raw.githubusercontent.com/Aresikuli/TrackIQ-local/51ab76d7fdb4fe5e33cd04773b3cd54b4e47fc8f/TrackIQ-local.apk) su Android 10 o successivo con Android System WebView aggiornato. Apri il file e conferma l’installazione. Se richiesto, autorizza il browser o il gestore file a installare questa app. Puoi revocare il permesso dopo l’installazione.

Apri **Nuova analisi**, scegli disciplina e livello e tocca **Trascina o seleziona un video**. Per la prima prova usa un MP4 H.264/AAC di pochi secondi. Tocca il busto dell’atleta e aggiungi altri punti nei passaggi affollati. Avvia l’analisi e tieni l’app in primo piano. Le demo sono incluse.

Il modello MediaPipe e il motore audio sono nel pacchetto. L’app non richiede accesso a Internet. Lo storico resta sul dispositivo e viene cancellato disinstallando l’app. Salva i PDF che desideri conservare usando il selettore di Android.

## Differenze rispetto al computer

Il telefono decodifica i filmati con WebView. La compatibilità di MOV, HEVC, WebM e delle tracce audio dipende dal dispositivo. Manca la conversione automatica FFmpeg. Il limite è 100 MB e da 0,4 a 30 secondi. Se la frequenza media non è leggibile dal contenitore MP4, l’app usa 30 fps. Controlla i tempi prima di interpretare le misure.

La versione Android seleziona una traiettoria tra un massimo di quattro pose per campione usando movimento, dimensioni, continuità e tocchi manuali. Campiona fino a 20 pose al secondo. Il tracciamento, i picchi acustici e i punteggi possono differire dal desktop. Le prestazioni dipendono dal telefono. Per ridurre i tempi, ritaglia il video intorno al gesto.

## Compilazione da Linux

Servono Node.js 24, curl, JDK 17 o 21, Android SDK Platform 35 e Build Tools 35.0.0. Imposta ANDROID_HOME sul percorso assoluto dell’SDK, KEYSTORE sul file di firma e STOREPASS sulla password del keystore e della chiave. Usa una chiave dedicata e conservala per gli aggiornamenti. Dalla radice del progetto esegui

```sh
npm ci
node model.mjs
bash android/build.sh
```

Il file firmato è in `android/build/TrackIQ-local.apk`. Per provare il motore web in Chromium, servi `android/build/web` su 127.0.0.1 alla porta 3036 e lancia `node android/check.mjs`. Questo controllo non copre il selettore di file e il salvataggio PDF nativi.
