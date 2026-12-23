import { Privacy, Target } from './LocalVideo'
import React, { useEffect, useRef, useState } from 'react'
import {
  X,
  UploadCloud,
  LoaderCircle,
  ArrowRight,
  Plus,
  Play,
  Pause,
  Trash2,
  History,
  StepBack,
  StepForward,
  FileVideo,
} from 'lucide-react'
import { groups, levels, profile } from './sports'
import { overall, stamp, analyze } from './analysis'
import { IconButton } from './Player'
import { demos } from './demo'
export function Dialog({ children, close, lock = false }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!lock) close()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !lock) close()
      }}
    >
      <section className="dialogBody">
        {!lock && (
          <IconButton title="Chiudi" onClick={close}>
            <X />
          </IconButton>
        )}
        {children}
      </section>
    </dialog>
  )
}
export function Upload({ done, close, available, reuse, previous }) {
  const initial = reuse || previous
  const [anchors, track] = useState(previous?.anchors || [])
  const [duration, setDuration] = useState(0)
  const [confirmed, confirm] = useState(false)
  const [hash, setHash] = useState('')
  const [category, cat] = useState(
      initial && groups.slice(6).some((g) => g.includes(initial.event)) ? 1 : 0,
    ),
    [event, sport] = useState(initial?.event || '100 m'),
    [level, change] = useState(initial?.level || 'Agonista')
  const [file, select] = useState(() =>
      previous
        ? new File([previous.blob], previous.filename, { type: previous.blob.type })
        : null,
    ),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [drag, over] = useState(false)
  const abort = useRef()
  const initialFile = useRef(file)
  const pointsKey = JSON.stringify(anchors)
  const local =
    hash &&
    available.find(
      (c) =>
        (c.hash === hash || (c === previous && file === initialFile.current)) &&
        c.blob &&
        !c.report.provider &&
        JSON.stringify(c.anchors || []) === pointsKey,
    )
  useEffect(() => {
    if (!file) return
    let cancelled = false
    file
      .arrayBuffer()
      .then((buffer) => crypto.subtle.digest('SHA-256', buffer))
      .then((digest) => {
        if (!cancelled)
          setHash(
            Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join(''),
          )
      })
      .catch(() => {
        if (!cancelled) warn('Verifica del file non riuscita. Riprova in HTTPS.')
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const [stage, setStage] = useState('')
  function recalculate(source) {
    const { blob, data, filename, hash } = source
    const report = analyze(
      data,
      event,
      level,
      source.event === event && !source.report.provider ? source.report.times : undefined,
    )
    done({
      data,
      blob,
      event,
      level,
      filename,
      report,
      hash,
      stats: { reused: true },
      id: crypto.randomUUID(),
      url: URL.createObjectURL(blob),
      at: report.fixes[0]?.[0] ?? report.times[0],
      anchors: source.anchors,
      drawings: source.drawings,
      reference: source.reference,
      extras: source.extras,
      segment: source.segment,
    })
  }
  function choose(f) {
    over(false)
    if (!f) return
    if (
      f.size > 100 * 1024 ** 2 ||
      !(/video/.test(f.type) || /\.(mp4|mov|avi|m4v|webm|mkv)$/i.test(f.name))
    ) {
      warn('Scegli un video fino a 100 MB.')
      select(null)
      return
    }
    warn('')
    if (f === file) return
    track([])
    setHash('')
    setDuration(0)
    confirm(false)
    select(f)
  }
  async function start() {
    if (reuse) return recalculate(reuse)
    if (local) return recalculate(local)
    if (!file || busy) return
    wait(true)
    warn('')
    try {
      abort.current = new AbortController()
      const { signal } = abort.current
      setStage('Estrazione della posa 3D e del ritmo audio…')
      if(import.meta.env.MODE==='android'){
        const {mobileAnalysis}=await import('./mobile')
        const result=await mobileAnalysis(file,event,level,anchors,signal,setStage)
        signal.throwIfAborted()
        done({...result,event,hash,anchors,level,blob:file,filename:file.name,url:URL.createObjectURL(file),id:crypto.randomUUID(),at:result.report.fixes[0]?.[0]??result.report.times[0]})
        return
      }
      const body = new FormData()
      body.set('video', file)
      body.set('level', level)
      body.set('event', event)
      body.set('anchors', pointsKey)
      const res = await fetch('/api/analyze', {
        method: 'POST',
        body,
        signal,
      })
      if (res.headers.get('content-type')?.includes('application/json')) {
        warn((await res.json()).error || 'Risposta non valida')
        return
      }
      if (!res.ok) throw Error('Upload')
      setStage('Preparazione del report e del Coach…')
      const response = await res.blob()
      const length = new DataView(await response.slice(0, 4).arrayBuffer()).getUint32(0)
      const { data, report, stats } = JSON.parse(await response.slice(4, 4 + length).text())
      const blob = stats.native ? file : response.slice(4 + length, undefined, 'video/mp4')
      signal.throwIfAborted()
      done({
        event,
        hash,
        anchors,
        stats: { ...stats, bytes: response.size },
        level,
        data,
        report,
        blob,
        url: URL.createObjectURL(blob),
        id: crypto.randomUUID(),
        filename: file.name,
        at: report.fixes[0]?.[0] ?? report.times[0],
      })
    } catch (e) {
      if (e.name !== 'AbortError')
        warn(import.meta.env.MODE==='android' ? 'Analisi interrotta. '+e.message : 'Analisi interrotta. Verifica che il server locale sia attivo e riprova.')
    } finally {
      wait(false)
    }
  }
  return (
    <Dialog close={close} lock={busy}>
      {busy ? (
        <div className="waiting">
          <LoaderCircle className="spin accent" size={40} />
          <h2>Analisi in corso</h2>
          <p>{stage}</p>
          <button className="secondary" onClick={() => abort.current.abort()}>
            Annulla
          </button>
        </div>
      ) : (
        <>
          <h2>{reuse ? 'Ricalcola report' : 'Nuova analisi'}</h2>
          <p>
            {reuse
              ? 'Usa le stesse misure senza ricaricare il file o consumare una nuova analisi.'
              : 'Analisi locale · nessun credito richiesto · massimo 30 s'}
          </p>
          <label>Categoria</label>
          <div className="switch">
            {['Track Events · Corse', 'Field Events · Salti e lanci'].map((t, i) => (
              <button
                key={i}
                className={category === i ? 'on' : ''}
                onClick={() => {
                  cat(i)
                  if (i !== category) sport(i ? 'Salto in lungo' : '100 m')
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <label htmlFor="event">Disciplina</label>
          <select id="event" value={event} onChange={(e) => sport(e.target.value)}>
            {groups.slice(category ? 6 : 0, category ? 8 : 6).map(([name, , ...sports]) => (
              <optgroup key={name} label={name}>
                {sports.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <small>{profile(event).focus}</small>
          <label>Livello</label>
          <div className="switch">
            {levels.map((l) => (
              <button key={l} className={l === level ? 'on' : ''} onClick={() => change(l)}>
                {l}
              </button>
            ))}
          </div>
          {!reuse && (
            <>
              <label
                className={'drop ' + (drag ? 'drag' : '')}
                onDragOver={(e) => {
                  e.preventDefault()
                  over(true)
                }}
                onDragLeave={() => over(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  choose(e.dataTransfer.files[0])
                }}
              >
                <input
                  type="file"
                  accept="video/*,.mov,.mkv"
                  onChange={(e) => choose(e.target.files[0])}
                />
                {file ? <FileVideo /> : <UploadCloud />}
                <b>{file ? file.name : 'Trascina o seleziona un video'}</b>
                <small>
                  {file ? 'Tocca per sostituire' : 'MP4, MOV, WebM · 30 secondi · 100 MB'}
                </small>
              </label>
              {previous && <small>Modificare i punti avvia una nuova analisi locale.</small>}
              {file && hash && (
                <Target
                  key={hash}
                  {...{ file, anchors, duration, setDuration }}
                  update={track}
                />
              )}
              <Privacy />
              {file && !local && (
                <>
                  {duration > 30 && <p role="alert">Scegli una clip fino a 30 secondi.</p>}
                  <label className="rights">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => confirm(e.target.checked)}
                    />
                    <span>
                      Ho il diritto di caricare la clip e ho letto l’informativa. Video e audio
                      vengono elaborati su questo dispositivo.
                    </span>
                  </label>
                </>
              )}
              {local && <p>Video già analizzato. Ricalcolo gratuito.</p>}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary wide"
            disabled={!reuse && !local && (!file || !hash || !confirmed || duration > 30)}
            onClick={start}
          >
            {reuse ? 'Ricalcola' : 'Avvia analisi'} <ArrowRight />
          </button>
        </>
      )}
    </Dialog>
  )
}
export function HistoryView({ items, open, remove, create }) {
  const [query, search] = useState('')
  const visible = items.filter((c) =>
    [c.event, c.level, c.filename, ...(c.extras || []).map((m) => m.name)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  return items.length ? (
    <>
      <div className="historySearch">
        <input
          type="search"
          aria-label="Cerca nello storico"
          placeholder="Disciplina, livello, file o marker"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <span role="status">
          {visible.length} di {items.length}
        </span>
      </div>
      {!visible.length && (
        <p>
          Nessun risultato. <button onClick={() => search('')}>Mostra tutte le analisi</button>
        </p>
      )}
      <div className="history">
        {visible.map((c) => (
          <article key={c.key} className="panel">
            <button onClick={() => open(c)}>
              <div className="thumb">
                {c.cover ? (
                  <img src={c.cover} />
                ) : (
                  <video muted playsInline src={c.url + '#t=0.1'} />
                )}
                <Play />
              </div>
              <div>
                <h3>
                  {c.event} · {c.level}
                </h3>
                <p>
                  {new Date(c.saved).toLocaleString('it-IT', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                  {c.demo ? ' · Demo' : ''}
                </p>
                <small>{c.filename}</small>
              </div>
              <b>
                {overall(c.report) ?? '–'}
                <small> / 100</small>
              </b>
            </button>
            <IconButton title="Elimina analisi" onClick={() => remove(c)}>
              <Trash2 />
            </IconButton>
          </article>
        ))}
      </div>
    </>
  ) : (
    <div className="empty panel">
      <History />
      <h2>Il tuo storico è vuoto</h2>
      <p>Usa “Salva” per conservare le analisi in questo browser.</p>
      <button className="primary" onClick={create}>
        <Plus />
        Nuova analisi
      </button>
    </div>
  )
}
export function Compare({ items }) {
  const all = [...items, ...demos]
  const [pair, pick] = useState([0, 1]),
    [t, setT] = useState(0),
    [running, run] = useState(false),
    [rate, speed] = useState(1),
    [phase, selectPhase] = useState(1),
    [sync, align] = useState(false)
  const videos = useRef([]),
    clips = pair.map((id) => all[id] || all[0])
  const offsets = clips.map((c) => (sync ? c.report.times[phase] : 0))
  const limit = Math.min(...clips.map((c, i) => c.data.duration - offsets[i]))
  const pause = () => {
    videos.current.forEach((v) => v?.pause())
    run(false)
  }
  const seek = (n) => {
    const time = Math.max(0, Math.min(n, limit))
    videos.current.forEach((v, i) => {
      if (v) v.currentTime = offsets[i] + time
    })
    setT(time)
  }
  useEffect(() => {
    pause()
    seek(0)
  }, [pair, sync, phase])
  useEffect(() => {
    if (!running) return
    let id
    function loop() {
      const [a, b] = videos.current
      if (a.paused && !a.ended) {
        pause()
        return
      }
      const elapsed = a.currentTime - offsets[0]
      if (elapsed >= limit - 0.012 || a.ended || b.ended) {
        pause()
        seek(limit)
        return
      }
      if (Math.abs(b.currentTime - offsets[1] - elapsed) > 0.065)
        b.currentTime = elapsed + offsets[1]
      setT(elapsed)
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [running])
  function toggle() {
    if (running) return pause()
    if (t >= limit - 0.02) seek(0)
    run(true)
    videos.current.forEach((v) => {
      v.playbackRate = rate
      v.play().catch(pause)
    })
  }
  const diff =
    clips[0].event === clips[1].event && clips.every((c) => overall(c.report) != null)
      ? overall(clips[1].report) - overall(clips[0].report)
      : null
  return (
    <section className="compare panel">
      <div className="pair">
        {clips.map((c, i) => (
          <div key={i}>
            <label>{i ? 'Dopo' : 'Prima'}</label>
            <select
              aria-label={i ? 'Dopo' : 'Prima'}
              value={pair[i]}
              onChange={(e) => {
                const k = +e.target.value
                pick(k === pair[1 - i] ? [pair[1], pair[0]] : pair.with(i, k))
              }}
            >
              {all.map((x, j) => (
                <option key={j} value={j}>
                  {x.event} · {x.saved ? new Date(x.saved).toLocaleString('it-IT') : 'Demo'}{' '}
                  {x.filename}
                </option>
              ))}
            </select>
            <video
              muted
              playsInline
              ref={(el) => (videos.current[i] = el)}
              src={c.url}
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = offsets[i]
              }}
            />
            <div className="between">
              <b>{overall(c.report) ?? '–'} / 100</b>
              <small>{stamp(offsets[i] + t)}</small>
            </div>
          </div>
        ))}
      </div>
      <input
        aria-label="Posizione confronto"
        type="range"
        min="0"
        max={limit}
        step=".001"
        value={t}
        onChange={(e) => {
          pause()
          seek(+e.target.value)
        }}
      />
      <div className="sync">
        <IconButton
          title="Indietro"
          onClick={() => {
            pause()
            seek(t - 1 / clips[0].data.fps)
          }}
        >
          <StepBack />
        </IconButton>
        <button
          className="play"
          aria-label={running ? 'Pausa' : 'Riproduci insieme'}
          onClick={toggle}
        >
          {running ? <Pause /> : <Play />}
        </button>
        <IconButton
          title="Avanti"
          onClick={() => {
            pause()
            seek(t + 1 / clips[0].data.fps)
          }}
        >
          <StepForward />
        </IconButton>
        <select
          aria-label="Velocità confronto"
          value={rate}
          onChange={(e) => {
            speed(+e.target.value)
            videos.current.forEach((v) => (v.playbackRate = +e.target.value))
          }}
        >
          {[0.25, 0.5, 1].map((n) => (
            <option key={n} value={n}>
              {n}x
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={sync} onChange={(e) => align(e.target.checked)} />{' '}
          Allinea
        </label>
        <select
          aria-label="Fase di allineamento"
          value={phase}
          onChange={(e) => {
            selectPhase(+e.target.value)
            align(true)
          }}
        >
          {clips[0].report.times.map((_, i) => {
            const names = clips.map((c) => (c.report.phases || profile(c.event).phases)[i])
            return (
              <option key={i} value={i}>
                {i + 1} · {[...new Set(names)].join(' / ')}
              </option>
            )
          })}
        </select>
      </div>
      <p>
        {diff != null && 'Differenza punteggio · ' + (diff > 0 ? '+' : '') + diff + ' punti. '}
        {clips[0].event !== clips[1].event &&
          'Scegli la stessa disciplina per un confronto omogeneo.'}
      </p>
    </section>
  )
}
