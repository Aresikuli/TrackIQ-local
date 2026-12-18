import sprint from './data/sprint.json'
import start from './data/start.json'
import jump from './data/jump.json'
import { profile } from './sports'
import { frameTime } from './analysis'
function demo(id, event, data, at, scores, times, fixes, metrics) {
  const { drills, focus } = profile(event)
  return {
    id,
    event,
    level: 'Agonista',
    demo: true,
    at: frameTime(at, data),
    url: '/clips/' + id + '.mp4',
    cover: '/clips/' + id + '.jpg',
    data,
    report: {
      scores,
      times: times.map((t) => frameTime(t, data)),
      fixes: fixes.map(([t, ...rest]) => [frameTime(t, data), ...rest]),
      metrics,
      focus,
      drills,
    },
  }
}
export const demos = [
  demo(
    'sprint',
    '100 m',
    sprint,
    4.92,
    [82, 88, 91, 83],
    [0.48, 1.8, 4.2, 5.6],
    [
      [
        4.92,
        'Appoggio troppo avanzato',
        'Il piede atterra davanti al bacino. Riduci la fase frenante richiamando il piede sotto il corpo.',
      ],
      [
        2.4,
        'Inclinazione del busto',
        'Il busto si rialza troppo presto. Mantieni la spinta in avanti nei primi appoggi per accelerare meglio.',
      ],
      [
        5.36,
        'Richiamo del ginocchio',
        'Una risalita tardiva della coscia rallenta il cambio di gamba. Guida il recupero con il ginocchio.',
      ],
    ],
    [
      ['Frequenza passi', '4,4 Hz'],
      ['Contatto al suolo', '104 ms'],
      ['Inclinazione busto', '12°'],
      ['Simmetria degli appoggi', '94%'],
      ['Passo medio', '2,12 m'],
    ],
  ),
  demo(
    'start',
    '60 m',
    start,
    5.25,
    [90, 81, 84, 77],
    [0.45, 3.8, 4.6, 5.5],
    [
      [
        4.5,
        'Primo passo lungo',
        'La ricerca del terreno in avanti rallenta la spinta. Porta il piede verso il basso.',
      ],
      [
        3.83,
        'Spinta iniziale',
        'Una distensione incompleta riduce l’impulso. Spingi all’indietro prima di richiamare la gamba.',
      ],
      [
        5.25,
        'Azione delle braccia',
        'Il gomito sale lateralmente. Guida il movimento lungo la corsia per contenere la rotazione.',
      ],
    ],
    [
      ['Angolo di spinta', '46°'],
      ['Primo passo', '1,05 m'],
      ['Contatto iniziale', '181 ms'],
      ['Frequenza passi', '3,9 Hz'],
    ],
  ),
  demo(
    'jump',
    'Salto in lungo',
    jump,
    2.98,
    [88, 79, 85, 80],
    [1.4, 2.68, 2.94, 3.28],
    [
      [
        2.73,
        'Asse di stacco',
        'Il bacino scende alla battuta. Mantieni il fianco alto per conservare la velocità della rincorsa.',
      ],
      [
        3.23,
        'Chiusura anticipata',
        'I piedi scendono presto. Proietta i talloni in avanti per guadagnare centimetri in sabbia.',
      ],
      [
        2.13,
        'Ritmo degli appoggi',
        'La frequenza cala negli ultimi passi. Evita di cercare il riferimento allungando la falcata.',
      ],
    ],
    [
      ['Angolo di decollo', '19°'],
      ['Tempo di volo', '0,56 s'],
      ['Ultimi 3 appoggi', '0,23 · 0,24 · 0,26 s'],
      ['Contatto di stacco', '135 ms'],
    ],
  ),
]
demos[1].report.phases = ['Posizione', 'Spinta', 'Primo passo', 'Accelerazione']
