import { Costs } from './Costs'
import React, { useState } from 'react'
import { Activity, Download, Play, Info, Dumbbell, ChevronRight } from 'lucide-react'
import { IconButton } from './Player'
import { profile } from './sports'
import { overall, stamp, manualMetrics } from './analysis'
export function Gauge({ score }) {
  return (
    <div className="gauge">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="53" />
        {score != null && (
          <circle
            cx="60"
            cy="60"
            r="53"
            pathLength="100"
            strokeDasharray={score + ' 100'}
            strokeLinecap="round"
            style={{ stroke: 'var(--accent)' }}
          />
        )}
      </svg>
      <b>{score ?? '–'}</b>
      <span>/ 100</span>
    </div>
  )
}
export function Report({ clip, seek, pdf, info, update, reuse, retarget }) {
  const { report: r, event, level, demo } = clip
  const phases = r.phases || profile(event).phases
  const [tab, go] = useState(0),
    [selected, select] = useState(-1)
  return (
    <section className="report panel">
      <div className="reportHead">
        <Activity className="accent" size={23} />
        <h2>Report tecnico</h2>
        <IconButton title="Scarica PDF" onClick={pdf}>
          <Download />
        </IconButton>
      </div>
      {clip.data.tracking && !demo && (
        <div className="trackNotice">
          <strong>
            {clip.data.tracking.manual ? 'Atleta selezionato' : 'Selezione automatica'} ·{' '}
            {clip.data.tracking.coverage}% dei campioni
          </strong>
          <br />
          {clip.data.tracking.coverage < 80
            ? 'Controlla i tratti mancanti e i passaggi tra più persone. '
            : ''}
          {clip.stats?.reused ? 'Ricalcolo locale.' : ''}
          <button className="link" onClick={retarget}>
            Rivedi selezione atleta <ChevronRight size={14} />
          </button>
        </div>
      )}
      <div className="summary">
        <div className="score">
          <Gauge score={overall(r)} />
          <small>Punteggio tecnico</small>
        </div>
        <div className="bars">
          {phases.map((p, i) => (
            <button key={i} title={'Vai a ' + stamp(r.times[i])} onClick={() => seek(r.times[i])}>
              <span>
                {p}
                <b>{r.scores[i] ?? '–'}</b>
              </span>
              <i>
                <em style={{ width: (r.scores[i] || 0) + '%' }} />
              </i>
            </button>
          ))}
        </div>
      </div>
      <div className="tabs">
        {['Correzioni', 'Esercizi', 'Metriche'].map((t, i) => (
          <button key={t} onClick={() => go(i)} className={i === tab ? 'chosen' : ''}>
            {t}
            {!i && <span>{r.fixes.length}</span>}
          </button>
        ))}
      </div>
      <div className="tabBody" key={tab}>
        {tab === 0 && (
          <>
            {r.fixes.map(([t, title, body], i) => (
              <button
                key={i}
                onClick={() => {
                  seek(t)
                  select(i)
                }}
                className={'fix ' + (selected === i ? 'current' : '')}
              >
                <span className="num">{i + 1}</span>
                <div>
                  <div className="fixTitle">
                    <h3>{title}</h3>
                    <span>
                      <Play size={11} fill="currentColor" />
                      {stamp(t)}
                    </span>
                  </div>
                  <p>{body}</p>
                </div>
              </button>
            ))}
            {!r.fixes.length && (
              <div className="noData">
                <ScanMessage score={overall(r)} />
              </div>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            {r.drills.map((d, i) => (
              <article className="fix" key={i}>
                <span className="num">
                  <Dumbbell size={17} />
                </span>
                <div>
                  <h3>{d.split('|')[0]}</h3>
                  <p>{d.split('|')[1]}</p>
                </div>
              </article>
            ))}
            <p className="coach">
              {level === 'Principiante'
                ? 'Inizia con una serie a bassa intensità.'
                : level === 'Master'
                  ? 'Allunga i recuperi e riduci il volume se la tecnica peggiora.'
                  : 'Recupera tra le serie finché il gesto torna fluido.'}
            </p>
          </>
        )}
        {tab === 2 && (
          <div className="metrics">
            <h3>{r.focus}</h3>
            <Measures clip={clip} update={update} />
            <Costs clip={clip} />
            {!demo && (
              <button className="secondary wide" onClick={reuse}>
                Cambia disciplina o livello
              </button>
            )}
            {[...manualMetrics(clip), ...r.metrics].map(([key, value], i) => (
              <div key={i}>
                <span>{key}</span>
                <b>{value}</b>
              </div>
            ))}
            <p>
              {demo
                ? 'Dati di esempio e audio ricostruito per la demo.'
                : r.provider
                  ? 'Analisi del servizio multimodale.'
                  : 'Stime 2D sul piano della ripresa. I picchi audio possono includere rumori e voci.'}
            </p>
          </div>
        )}
      </div>
      <button className="info" onClick={info}>
        <Info size={15} />
        {demo
          ? 'Come leggere il report'
          : r.provider
            ? 'Metodo di analisi'
            : 'Stime automatiche · Verifica le fasi'}
        <ChevronRight size={14} />
      </button>
    </section>
  )
}
function ScanMessage({ score }) {
  return score === null
    ? 'Dati insufficienti per il punteggio. Usa una ripresa laterale con l’atleta interamente visibile. Puoi comunque usare gli strumenti manuali.'
    : 'Nessuna priorità emersa nelle fasi misurabili. Verifica gli appoggi nel video.'
}
function Measures({ clip, update }) {
  const { type } = profile(clip.event)
  const instructions = {
    sprint:
      'Segna contatto e distacco del piede per misurare il GCT. Traccia una linea tra caviglia e anca per leggere l’angolo di spinta.',
    distance:
      'Segna contatto e distacco dello stesso piede per verificare il tempo di appoggio. Confronta la verticale del bacino e il piede.',
    jump: 'Segna stacco e atterraggio. Traccia la direzione del bacino in uscita per leggere l’angolo di decollo.',
    throw:
      'Segna gli appoggi, il rilascio e il blocco. Traccia una linea tra due posizioni successive dell’attrezzo dopo il rilascio per stimare l’angolo.',
    relay:
      'Segna il comando e la presa del testimone. Per la velocità di ingresso, usa due marker sui riferimenti e dividi la distanza per i secondi trascorsi.',
    hurdle:
      'Segna due passaggi e conta i picchi fra le barriere. Misura le distanze di stacco e di arrivo con linee orizzontali.',
    steeple:
      'Segna l’attacco e l’uscita dalla riviera. Confronta le distanze di stacco e di ripresa.',
  }
  const lines = clip.drawings?.filter((d) => d.tool === 'line') || []
  return (
    <details className="measures">
      <summary>Misure manuali</summary>
      <p>{instructions[type]}</p>
      <p>
        Usa la bandierina per aggiungere marker. Qui vedrai i tempi tra marker consecutivi e gli
        angoli dei disegni.
      </p>
      {lines.length > 0 && (
        <>
          <p>
            Per le distanze, traccia come prima linea un riferimento noto. Aggiungi le altre linee
            sullo stesso piano, a camera fissa.
          </p>
          <label>
            Lunghezza della prima linea (m)
            <input
              type="number"
              min="0.01"
              step="any"
              value={clip.reference ?? ''}
              onChange={(e) => update({ reference: e.target.value })}
            />
          </label>
        </>
      )}
    </details>
  )
}
