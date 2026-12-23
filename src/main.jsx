import { Privacy } from './LocalVideo'
import './credit.css'
import { Coach } from './Coach'
import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { entries, set, del } from 'idb-keyval'
import {
  ScanLine,
  History,
  Columns2,
  ShieldCheck,
  ChevronDown,
  Plus,
  Bookmark,
  Clapperboard,
  Check,
  Play,
  Layers,
  CheckCircle2,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './motion.css'
import { demos } from './demo'
import { Player } from './Player'
import { Report } from './Report'
import { Dialog, Upload, Compare, HistoryView } from './Flows'
import { stamp } from './analysis'
const nav = [
  [ScanLine, 'Analisi'],
  [History, 'Storico'],
  [Columns2, 'Confronto'],
]
function App() {
  const [coaching, coach] = useState(false),
    [activeMark, setMark] = useState(0)
  const [page, go] = useState(0),
    [clip, show] = useState(demos[0]),
    [modal, open] = useState('')
  const [items, history] = useState([]),
    [message, toast] = useState(''),
    [target, remove] = useState(null)
  const [revision, reload] = useState(0),
    [name, rename] = useState(localStorage.getItem('tiq-name') || 'Marco Rossi')
  const media = useRef(new Set())
  const control = useRef(),
    timer = useRef()
  useEffect(() => {
    const live = new Set([clip, ...items].filter((c) => c.blob).map((c) => c.url))
    for (const url of media.current) if (!live.has(url)) URL.revokeObjectURL(url)
    media.current = live
  }, [clip, items])
  function notify(s) {
    clearTimeout(timer.current)
    toast(s)
    timer.current = setTimeout(() => toast(''), 3000)
  }
  function close() {
    open('')
  }
  function modalOpen(type) {
    control.current?.pause()
    if (page === 2) document.querySelectorAll('.pair video').forEach((v) => v.pause())
    open(type)
  }
  function create() {
    modalOpen('upload')
  }
  function changePage(i) {
    if (i !== page && page === 0 && control.current) show({ ...clip, at: control.current.time() })
    go(i)
    window.scrollTo(0, 0)
  }
  function load(c) {
    coach(false)
    setMark(0)
    show(c)
    reload((r) => r + 1)
    go(0)
    window.scrollTo(0, 0)
    close()
  }
  useEffect(() => {
    entries()
      .then((list) =>
        history(
          list
            .filter(([k]) => String(k).startsWith('tiq-'))
            .map(([k, c]) => (c.blob ? { ...c, url: URL.createObjectURL(c.blob) } : c))
            .sort((a, b) => b.saved - a.saved),
        ),
      )
      .catch(() => notify('Archivio locale non disponibile'))
  }, [])
  async function save() {
    const c = {
      ...clip,
      key: clip.key || 'tiq-' + crypto.randomUUID(),
      saved: Date.now(),
      at: control.current.time(),
      dirty: false,
    }
    try {
      await set(c.key, c)
      history((list) => [c, ...list.filter((x) => x.key !== c.key)])
      show((prev) => (prev === clip ? c : prev))
      notify('Analisi salvata nello storico')
    } catch {
      notify('Spazio insufficiente per salvare il video')
    }
  }
  async function exportPDF() {
    try {
      const pdf = (await import('./pdf')).default
      pdf(clip)
      notify('PDF pronto')
    } catch {
      notify('Esportazione non riuscita')
    }
  }
  const current = clip.key && !clip.dirty
  return (
    <>
      <header>
        <div className="shell top">
          <button className="brand" onClick={() => changePage(0)}>
            <img src="/mark.svg" alt="" />
            <strong>
              Track<span>IQ</span>
            </strong>
          </button>
          <nav>
            {nav.map(([Icon, t], i) => (
              <button
                key={i}
                className={page === i ? 'selected' : ''}
                onClick={() => changePage(i)}
              >
                <Icon />
                {t}
              </button>
            ))}
          </nav>
          <div className="account">
            <button className="upgrade" onClick={() => modalOpen('local')}>
              <ShieldCheck /> Locale
            </button>
            <button className="avatar" aria-label="Profilo" onClick={() => modalOpen('account')}>
              <span>
                {name
                  .split(' ')
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="titleRow">
          <h1>{['Analisi video', 'Storico', 'Confronto'][page]}</h1>
          {!page && clip.demo && (
            <button className="demoBadge" onClick={() => modalOpen('demos')}>
              <Layers size={15} />
              Demo
              <ChevronDown size={14} />
            </button>
          )}
          <div className="actions">
            {page === 0 && (
              <button aria-label="Salva analisi" className="secondary" onClick={save}>
                <Bookmark fill={current ? 'currentColor' : 'none'} />
                <span>{current ? 'Salvata' : 'Salva'}</span>
              </button>
            )}
            <button className="primary" onClick={create}>
              <Plus />
              Nuova analisi
            </button>
          </div>
        </div>
        {page === 0 && (
          <div className="workspace">
            <Player
              key={revision}
              {...{ clip, notify, control, coaching, coach, setMark }}
              update={(patch) => show({ ...clip, ...patch, dirty: true })}
            />
            {coaching ? (
              <Coach
                clip={clip}
                control={control}
                index={activeMark}
                close={() => {
                  control.current?.exitCoach()
                  coach(false)
                }}
              />
            ) : (
              <Report
                update={(patch) => show({ ...clip, ...patch, dirty: true })}
                key={'r' + revision}
                clip={clip}
                seek={(t) => {
                  control.current?.seek(t)
                  if (window.innerWidth <= 930)
                    document
                      .querySelector('.player')
                      .scrollIntoView({ block: 'center', behavior: 'smooth' })
                }}
                pdf={exportPDF}
                retarget={() => modalOpen('retarget')}
                reuse={() => modalOpen('reuse')}
                info={() => modalOpen('info')}
              />
            )}
            <div className="demos">
              <div className="demoHead">
                <Clapperboard size={19} />
                <h2>Clip demo</h2>
              </div>
              <DemoList clip={clip} load={load} />
            </div>
          </div>
        )}
        {page === 1 && (
          <HistoryView
            {...{ items, create }}
            open={load}
            remove={(c) => {
              remove(c)
              modalOpen('delete')
            }}
          />
        )}
        {page === 2 && <Compare items={items} />}
      </main>
      {(modal === 'upload' || modal === 'reuse' || modal === 'retarget') && (
        <Upload
          close={close}
          previous={modal === 'retarget' ? clip : null}
          reuse={modal === 'reuse' ? clip : null}
          available={[clip, ...items]}
          done={(c) => {
            load(c)
            notify(
              c.stats?.reused
                ? 'Report ricalcolato senza consumare un’analisi'
                : 'Analisi completata',
            )
          }}
        />
      )}
      {modal === 'local' && (
        <Dialog close={close}>
          <h2>TrackIQ Local</h2>
          <p>
            Analisi video sul tuo dispositivo. Tutti gli strumenti sono disponibili senza crediti AI.
          </p>
          <Privacy />
        </Dialog>
      )}
      {modal === 'demos' && (
        <Dialog close={close}>
          <h2>Clip demo</h2>
          <p>Le demo includono dati illustrativi e audio ricostruito.</p>
          <DemoList clip={clip} load={load} />
        </Dialog>
      )}
      {modal === 'account' && (
        <Dialog close={close}>
          <h2>Profilo locale</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const n = e.target.elements.person.value.trim()
              if (n) {
                rename(n)
                localStorage.setItem('tiq-name', n)
                close()
              }
            }}
          >
            <label htmlFor="person">Nome atleta</label>
            <input id="person" name="person" defaultValue={name} maxLength="50" required />
            <p className="fine">Il profilo e lo storico sono salvati solo in questo browser.</p>
            <button className="primary wide">Salva profilo</button>
          </form>
          <Privacy />
        </Dialog>
      )}
      {modal === 'delete' && (
        <Dialog close={close}>
          <h2>Eliminare l’analisi?</h2>
          <p>La prova di {target.event} verrà rimossa dallo storico di questo dispositivo.</p>
          <button
            className="primary wide"
            onClick={async () => {
              await del(target.key)
              history(items.filter((x) => x.key !== target.key))
              if (target.key === clip.key) show({ ...clip, key: null })
              close()
              notify('Analisi eliminata')
            }}
          >
            Elimina analisi
          </button>
        </Dialog>
      )}
      {modal === 'info' && (
        <Dialog close={close}>
          <h2>Come leggere il report</h2>
          {clip.demo && (
            <p>
              Questa demo usa video di allenamento, audio ricostruito e valutazioni illustrative. La
              posa è stimata dal video e può agganciare un altro atleta.
            </p>
          )}
          <h3>Analisi video</h3>
          <p>
            Seleziona una fase, un picco audio o una correzione per vedere il fotogramma. Usa le
            frecce della tastiera per spostarti di un frame. Con lo zoom attivo trascina l’immagine
            per centrarla.
          </p>
          <h3>Atleta 3D, fantasma e Coach</h3>
          <p>
            Il modello ricostruisce le articolazioni dalle linee della posa. Per ritoccare un
            segmento, disegna una linea o un angolo vicino ai punti articolari e scegli “Applica al
            3D”. Il ritocco modifica l’avatar nei fotogrammi vicini. Le misure del report restano
            quelle originali. Separa il fantasma per ruotarlo e confrontare il gesto. Il riferimento
            è illustrativo.
          </p>
          <h3>Misure e punteggi</h3>
          <p>
            Il totale è la media delle fasi valutabili. Per i caricamenti l’analisi locale stima
            quattro intervalli e confronta angoli, posizioni o ritmo con riferimenti euristici. Le
            priorità seguono gli scostamenti maggiori. Non è una valutazione validata.
          </p>
          <p>
            Verifica i marker con la bandierina e controlla che la posa segua il soggetto giusto.
            Con più persone, tagli o rallentamenti le stime possono risultare inattendibili. Usa i
            disegni per verificare traiettorie e angoli. I picchi sonori non identificano con
            certezza passi, comandi o rilasci.
          </p>
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {message}
        </div>
      )}
    </>
  )
}
function DemoList({ clip, load }) {
  return (
    <div className="demoList">
      {demos.map((d) => (
        <button
          key={d.id}
          className={'demoCard ' + (clip.id === d.id ? 'viewing' : '')}
          onClick={() => load(d)}
        >
          <div className="thumb">
            <img src={d.cover} />
            <Play size={14} fill="white" />
          </div>
          <div>
            <strong>
              {d.event}
              {d.event.endsWith(' m') ? ' piani' : ''}
            </strong>
            <small>
              {stamp(d.data.duration, false)} · {d.data.fps} fps
            </small>
          </div>
          {clip.id === d.id && (
            <i>
              <Check size={12} strokeWidth={3} />
            </i>
          )}
        </button>
      ))}
    </div>
  )
}
if (import.meta.env.MODE === "android") await Promise.all(demos.map(async demo => {demo.url = URL.createObjectURL(await (await fetch(demo.url)).blob())}))
createRoot(document.getElementById('root')).render(<App />)
