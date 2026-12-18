export const groups = [
  ['Velocità', 'sprint', '60 m', '100 m', '200 m', '400 m'],
  ['Mezzofondo', 'distance', '800 m', '1500 m', 'Miglio'],
  ['Fondo', 'distance', '5000 m', '10000 m'],
  ['Ostacoli', 'hurdle', '100 m ostacoli', '110 m ostacoli', '400 m ostacoli'],
  ['Siepi', 'steeple', '3000 m siepi'],
  ['Staffette', 'relay', '4×100 m', '4×400 m'],
  ['Salti', 'jump', 'Salto in lungo', 'Salto triplo', 'Salto in alto', 'Salto con l’asta'],
  [
    'Lanci',
    'throw',
    'Getto del peso',
    'Lancio del disco',
    'Lancio del giavellotto',
    'Lancio del martello',
  ],
]
export const levels = ['Principiante', 'Agonista', 'Master']
export function profile(event) {
  const group = groups.find((g) => g.slice(2).includes(event))
  if (!group) throw Error('Disciplina sconosciuta')
  const type = group[1],
    variant = groups.filter((g) => g[1] === type).flatMap((g) => g.slice(2)).indexOf(event)
  const p = profiles[type]
  const pick = (x) => (Array.isArray(x) ? x[variant] : x)
  return {
    type,
    phases: p.phases.map(pick),
    tips: p.tips.map(pick),
    drills: p.drills.map(pick),
    focus: pick(p.focus),
    keys: p.keys,
  }
}
const profiles = {
  sprint: {
    phases: ['Partenza', 'Accelerazione', 'Fase lanciata', 'Arrivo'],
    keys: ['extension', 'hip', 'reach', 'lean'],
    focus: [
      'Spinta sui blocchi e primo appoggio',
      'Drive e simmetria braccia-gambe',
      'Inclinazione in curva e uscita sul rettilineo',
      'Tenuta di busto e frequenza nel finale',
    ],
    tips: [
      'Completa la spinta dai blocchi lungo l’asse della gamba. Un primo passo troppo lungo frena l’uscita.',
      'Porta il ginocchio avanti mentre il busto si rialza gradualmente. Sollevarsi presto riduce la spinta orizzontale.',
      'Richiama il piede in dorsiflessione sotto il bacino. Cercare il terreno davanti rallenta la corsa.',
      'Mantieni spalle rilassate e braccia alternate alle gambe fino oltre la linea per non perdere frequenza.',
    ],
    drills: [
      'Spinte al muro|3 × 5 cambi di gamba mantenendo allineati spalla, anca e caviglia.',
      'Skip A|3 × 20 m con punta alta e appoggi rapidi sotto il bacino.',
      'Progressivi|3 × 40 m aumentando la velocità senza irrigidire le spalle.',
    ],
  },
  distance: {
    phases: ['Assetto', 'Appoggio', 'Ritmo', 'Finale'],
    keys: ['lean', 'reach', 'rhythm', 'lean'],
    focus: [
      'Economia ad alta velocità',
      'Regolarità in curva e sul rettilineo',
      'Economia sul miglio',
      'Stabilità della falcata a ritmo gara',
      'Deriva dell’assetto con la fatica',
    ],
    tips: [
      'Lascia il busto alto e leggermente inclinato dalle caviglie. Chiudersi in vita disperde energia.',
      'Riduci la ricerca del terreno in avanti per contenere la frenata e il tempo di contatto.',
      'Conta solo i picchi che coincidono con gli appoggi. Variazioni involontarie di ritmo aumentano il costo energetico.',
      'Confronta l’inclinazione iniziale con quella finale. Mantieni alto il bacino anche in affaticamento.',
    ],
    drills: [
      'Corsa in frequenza|3 × 30 s con appoggi leggeri e recupero camminando.',
      'Skip basso|3 × 20 m tenendo la caviglia attiva e il bacino stabile.',
      'Allunghi controllati|4 × 60 m a ritmo uniforme, con spalle rilassate fino alla fine.',
    ],
  },
  hurdle: {
    phases: ['Avvicinamento', 'Attacco', 'Valicamento', 'Uscita'],
    keys: ['rhythm', 'extension', 'hip', 'reach'],
    focus: [
      'Ritmo a tre passi e richiamo',
      'Attacco e distanza dalla barriera',
      'Alternanza della gamba di attacco e conteggio dei passi',
    ],
    tips: [
      'Verifica gli intervalli fra appoggi e la distanza di stacco. Accorciare l’ultimo passo bruscamente toglie velocità.',
      'Guida l’attacco con il ginocchio, poi distendi la gamba. Anticipare il piede alza la parabola.',
      'Riporta avanti il ginocchio di richiamo senza ruotare il busto per riprendere subito la corsa.',
      'Controlla la distanza di atterraggio dalla barriera. Un appoggio lontano dal bacino frena la ripartenza.',
    ],
    drills: [
      'Passaggi laterali|3 serie di 4 ostacoli bassi con richiamo controllato.',
      'Ritmica fra barriere|4 passaggi su 3 ostacoli bassi a distanza ridotta, con ritmo costante.',
      'Attacco a passo|2 × 6 attacchi per lato portando avanti il ginocchio prima del piede.',
    ],
  },
  relay: {
    phases: ['Ingresso', 'Comando', 'Cambio', 'Uscita'],
    keys: ['rhythm', 'lean', 'arm', 'reach'],
    focus: ['Accelerazione del ricevente e segnale vocale', 'Contatto visivo e velocità di ingresso'],
    tips: [
      'Confronta le velocità di ingresso dei due atleti. Un avvio tardivo obbliga il portatore a rallentare.',
      'Allinea il comando vocale o visivo con il gesto del ricevente per non anticipare la mano.',
      'Stabilizza la mano nel passaggio del testimone. Una presa incerta prolunga il cambio.',
      'Corri oltre lo scambio mantenendo frequenza e direzione per conservare velocità.',
    ],
    drills: [
      'Cambio da fermo|2 × 8 scambi alla voce, controllando la presa.',
      'Partenza su riferimento|4 accelerazioni da 20 m su segnale del compagno.',
      'Cambio in corsa|3 passaggi a velocità progressiva nella zona segnata.',
    ],
  },
  jump: {
    phases: [
      'Rincorsa',
      ['Stacco', 'Hop', 'Stacco', 'Imbucata'],
      ['Volo', 'Step', 'Valicamento', 'Inversione'],
      ['Atterraggio', 'Jump', 'Atterraggio', 'Atterraggio'],
    ],
    keys: ['rhythm', 'extension', 'hip', 'lean'],
    focus: [
      'Asse di stacco e angolo di decollo',
      'Distribuzione di hop, step e jump',
      'Curva, stacco e arco dorsale',
      'Caricamento dell’asta e inversione',
    ],
    tips: [
      'Controlla gli ultimi cinque appoggi. Cercare la tavola o il punto di stacco rompe la progressione.',
      [
        'Mantieni l’asse di spinta e completa la distensione. Un cedimento eccessivo dissipa velocità.',
        'Limita l’altezza dell’hop per conservare velocità nello step.',
        'Mantieni alto il fianco esterno alla curva per trasformare la velocità in elevazione.',
        'Coordina l’imbucata con l’ultimo appoggio per evitare un caricamento tardivo.',
      ],
      [
        'Controlla la rotazione in volo per poter distendere le gambe prima della sabbia.',
        'Richiama la coscia libera per non accorciare lo step.',
        'Porta il bacino sopra l’asticella prima di richiamare le gambe.',
        'Completa l’inversione in asse con l’asta per sfruttarne la restituzione elastica.',
      ],
      [
        'Porta i talloni avanti e il bacino oltre il primo contatto per non lasciare un segno arretrato.',
        'Chiudi il jump distendendo le gambe insieme, poi porta avanti il bacino.',
        'Completa il richiamo delle gambe e controlla la ricaduta al centro del materasso.',
        'Controlla l’uscita dall’asta e la ricaduta al centro del materasso.',
      ],
    ],
    drills: [
      'Rincorsa su riferimenti|4 rincorse brevi controllando gli ultimi cinque passi con segnali a terra.',
      [
        'Stacchi in sequenza|3 × 4 stacchi leggeri dopo tre passi di corsa.',
        'Balzi alternati|3 × 10 m di hop e step a bassa intensità.',
        'Corsa in curva|3 passaggi su un arco ampio con bacino alto.',
        'Presentazione dell’asta|3 × 4 presentazioni camminando con il tecnico.',
      ],
      [
        'Chiusura in sabbia|3 salti da fermo portando avanti i talloni.',
        'Triplo ridotto|3 sequenze da pochi passi mantenendo il ritmo.',
        'Stacco in curva|3 stacchi da tre passi senza asticella, con il tecnico.',
        'Oscillazioni alla sbarra|3 × 4 richiami delle ginocchia con assistenza.',
      ],
    ],
  },
  throw: {
    phases: [['Traslocazione', 'Giri', 'Rincorsa', 'Giri'], 'Posizione di forza', 'Rilascio', 'Blocco'],
    keys: ['rhythm', 'extension', 'arm', 'lean'],
    focus: [
      'Traslocazione e spinta finale',
      'Anticipo delle anche sul busto',
      'Passi incrociati e blocco anteriore',
      'Ritmo dei giri e doppio appoggio',
    ],
    tips: [
      [
        'Controlla il ritmo dei piedi dopo la traslocazione. Una pausa interrompe la spinta.',
        'Verifica il ritmo del giro e la ripresa del doppio appoggio.',
        'Mantieni il ritmo dei passi incrociati senza arretrare troppo il busto.',
        'Confronta la durata dei giri. Accelerare solo con le braccia riduce il raggio.',
      ],
      'Verifica la sequenza piedi, anche, busto e braccio. Aprire presto le spalle riduce il trasferimento di velocità.',
      'Controlla la traiettoria dell’attrezzo subito dopo il distacco. Un rilascio anticipato limita l’impulso.',
      'Completa il blocco in equilibrio per rimanere nella zona valida ed evitare il nullo.',
    ],
    drills: [
      [
        'Traslocazioni a vuoto|3 × 4 arrivi in posizione di forza senza attrezzo.',
        'Giri a vuoto|3 × 3 rotazioni con pausa in doppio appoggio.',
        'Passi incrociati|3 × 5 passi senza attrezzo mantenendo le spalle in linea.',
        'Giri ritmati|3 × 3 giri senza attrezzo su conteggio del tecnico.',
      ],
      'Sequenza da fermo|3 × 5 simulazioni lente dai piedi al braccio, senza attrezzo.',
      'Blocco controllato|3 × 4 gesti a vuoto mantenendo la posizione finale per due secondi.',
    ],
  },
}
profiles.steeple = { ...profiles.hurdle, focus: 'Ritmo tra le barriere e uscita dalla riviera' }
