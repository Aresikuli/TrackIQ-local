import React, { useState } from 'react'
import {
  ArrowRight,
  Target,
  Check,
  ListRestart,
  Activity,
  AudioLines,
  Dumbbell,
  Sparkles,
  Play,
  Link2,
} from 'lucide-react'
import { stamp } from './analysis'
import { profile } from './sports'
import { checkpoints, editedPose, poseQuality, compareAt } from './motion'

export function lesson(clip, mark) {
  const { report: r, data, event } = clip,
    pr = profile(event)
  const idx = mark.phase
  const candidates = r.fixes.filter(
    ([t]) => t >= r.times[idx] && t < (r.times[idx + 1] ?? data.duration),
  )
  const fix = candidates[0]
  const point = editedPose(clip, mark.t)
  const quality = poseQuality(point)
  const note =
    quality === 0
      ? 'L’atleta non è visibile con sufficiente chiarezza. Controlla la fase su un fotogramma leggibile.'
      : mark.custom
        ? 'Verifica l’allineamento nel punto che hai segnato. ' + pr.tips[idx]
        : fix?.[2] || pr.tips[idx]
  return { note, fix, quality, pr }
}

export function Coach({ clip, index, control, close }) {
  const { report, data, level } = clip
  const marks = checkpoints(clip)
  const mark = marks[index] || marks[0]
  const { note, fix, quality, pr } = lesson(clip, mark)
  const comparison = compareAt(clip, mark)
  const [topic, choose] = useState(0)
  const [checked, check] = useState([])
  const phaseNames = report.phases || pr.phases
  const exact = phaseNames[mark.phase]
  const drills = pr.drills
  const phaseDrill = drills[Math.min(mark.phase, 2)]
  const training = [phaseDrill, ...drills.filter((d) => d !== phaseDrill)]
  const audio = data.peaks.filter(
    (t) => t >= report.times[mark.phase] && t < (report.times[mark.phase + 1] ?? data.duration),
  )
  const mean =
    audio.length >= 2 ? Math.round(((audio.at(-1) - audio[0]) * 1000) / (audio.length - 1)) : null
  function goto(t) {
    if (t == null) control.current?.startGuide()
    else control.current?.seek(t)
    if (window.innerWidth <= 930)
      document.querySelector('.player').scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  return (
    <section className="report panel coachPanel">
      <div className="reportHead">
        <Sparkles size={21} className="accent" />
        <h2>Coach</h2>
        <button className="returnReport" onClick={close}>
          <Activity size={15} />
          Report
        </button>
      </div>
      <div className="lesson">
        <div className="labelRow">
          <span>
            CHECKPOINT {index + 1} / {marks.length}
          </span>
          <button onClick={() => goto(mark.t)}>
            {stamp(mark.t)} <Play size={11} fill="currentColor" />
          </button>
        </div>
        <h2>{mark.name}</h2>
        <p>{note}</p>
        <div className="indicators">
          {fix && quality > 0 && (
            <button className="priority" onClick={() => goto(fix[0])}>
              Rivedi a {stamp(fix[0])}
              <ArrowRight size={14} />
            </button>
          )}
          <span className={quality < 2 ? 'partial' : ''}>
            {quality === 2
              ? 'Posa stimata'
              : quality === 1
                ? 'Visibilità parziale'
                : 'Posa assente'}
          </span>
        </div>
        <div className="walk">
          <button className="tour" onClick={() => goto()}>
            <ListRestart size={16} />
            Inizia percorso
          </button>
          <div>
            {marks.map((m, i) => (
              <button
                key={m.t}
                title={m.name + ' · ' + stamp(m.t)}
                aria-label={'Checkpoint ' + (i + 1) + ' · ' + m.name}
                aria-pressed={i === index}
                onClick={() => goto(m.t)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="coachTabs">
        {[
          ['Tecnica', Target],
          ['Esercizi', Dumbbell],
          ['Ritmo', AudioLines],
        ].map(([label, Icon], i) => (
          <button key={i} className={i === topic ? 'on' : ''} onClick={() => choose(i)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      {topic === 0 && (
        <div className="coachSection">
          {comparison && (
            <>
              <h3>{comparison.label} · stima 3D</h3>
              <div className="compareAngles">
                <span>
                  Il tuo gesto <b>{comparison.athlete}°</b>
                </span>
                <span>
                  Fantasma <b>{comparison.ghost}°</b>
                </span>
              </div>
              <p className="contrastNote">
                Al checkpoint di {stamp(mark.t)}. I valori del fantasma illustrano il gesto e non
                sono obiettivi da raggiungere.
              </p>
            </>
          )}
          <h3>Prossima prova</h3>
          {quality > 0 ? (
            <p>
              {level === 'Principiante'
                ? 'Esegui il gesto a velocità ridotta.'
                : level === 'Master'
                  ? 'Procedi per intensità crescenti con recuperi ampi.'
                  : 'Ripeti il gesto alla stessa intensità.'}{' '}
              Prova «{phaseDrill.split('|')[0]}» e riprendi la fase di {exact.toLowerCase()} dalla
              stessa posizione per confrontarla.
            </p>
          ) : (
            <p>
              Posiziona la camera di lato e tieni nell’inquadratura un solo atleta a figura intera.
              Controlla che spalle, anche e piedi siano ben visibili.
            </p>
          )}
          <button className="textBtn" onClick={() => choose(1)}>
            Vedi gli esercizi <ArrowRight size={15} />
          </button>
          <details className="howToBind">
            <summary>
              <Link2 size={14} />
              Come correggere la posa
            </summary>
            <p>
              In Video, disegna una linea tra due articolazioni o misura un angolo vicino ai punti
              di ginocchio, anca o gomito. Controlla il lato proposto e scegli “Applica al 3D”. Il
              ritocco modifica l’avatar nei fotogrammi vicini. I punteggi usano le misure originali.
            </p>
          </details>
        </div>
      )}
      {topic === 1 && (
        <div className="coachSection">
          <h3>Allenamento · {level}</h3>
          <p>
            {level === 'Principiante'
              ? 'Inizia con una serie per esercizio a ritmo facile.'
              : level === 'Master'
                ? 'Lascia recuperi ampi e riduci il numero di serie se perdi il controllo.'
                : 'Riposa fino a quando riesci a ripetere il gesto con precisione.'}
          </p>
          {training.map((d, i) => {
            const done = checked.includes(d)
            return (
              <button
                key={d}
                className={'taskItem ' + (done ? 'done' : '')}
                aria-pressed={done}
                onClick={() => check(done ? checked.filter((x) => x !== d) : [...checked, d])}
              >
                <i>{done ? <Check size={14} /> : i + 1}</i>
                <span>
                  <b>{d.split('|')[0]}</b>
                  {d.split('|')[1]}
                </span>
              </button>
            )
          })}
          <small>{checked.length} / 3 completati in questa sessione</small>
        </div>
      )}
      {topic === 2 && (
        <div className="coachSection">
          <h3>Ritmo · {exact}</h3>
          <p>
            {data.wave.length
              ? audio.length +
                ' picchi rilevati nella fase. ' +
                (mean ? 'Intervallo medio di ' + mean + ' ms. ' : '') +
                'Tocca un picco per verificare se coincide con un appoggio o con il segnale che cerchi.'
              : 'Traccia audio assente. Aggiungi un marker a ogni appoggio e leggi gli intervalli in Metriche.'}
          </p>
          <div className="audioList">
            {audio.map((t) => (
              <button key={t} onClick={() => goto(t)}>
                <AudioLines size={13} />
                {stamp(t)}
              </button>
            ))}
          </div>
          <h3>Controllo sul campo</h3>
          <p>
            {pr.focus}. Usa un audio pulito a velocità reale e verifica gli intervalli fotogramma
            per fotogramma.
          </p>
        </div>
      )}
      <p className="champions">
        In arrivo · Modelli fantasma ispirati alla tecnica dei campioni mondiali.
      </p>
      <p className="limits">
        {clip.demo ? 'Demo con dati illustrativi e audio ricostruito. ' : ''}Il fantasma mostra una
        variante didattica basata sul gesto rilevato. Verifica le fasi e gli angoli con il tuo
        tecnico.
      </p>
    </section>
  )
}
