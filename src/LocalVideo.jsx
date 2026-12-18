import React, { useEffect, useRef, useState } from 'react'
import { ShieldCheck, Crosshair, X } from 'lucide-react'
import { stamp } from './analysis'

export function Privacy() {
  return (
    <details className="privacy">
      <summary>
        <ShieldCheck size={16} /> Privacy dei video
      </summary>
      <p>
        Video, audio e misure vengono elaborati sul tuo computer. Il servizio locale ascolta solo su
        questo dispositivo e usa il modello MediaPipe installato durante il setup.
      </p>
      <p>
        Al termine dell’analisi, TrackIQ rimuove le copie temporanee. Se scegli Salva, video,
        annotazioni e report restano nello storico del browser. Puoi rimuoverli con il cestino nello
        Storico.
      </p>
    </details>
  )
}

export function Target({ file, anchors, update, duration, setDuration }) {
  const video = useRef()
  const [time, seek] = useState(0),
    [size, resize] = useState(0.45)
  const [ratio, aspect] = useState(16 / 9)
  const [failed, fail] = useState(false)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    video.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  function mark(e) {
    const r = e.currentTarget.getBoundingClientRect()
    const t = video.current.currentTime
    const rest = anchors.filter((a) => Math.abs(a.t - t) > 0.08)
    if (rest.length >= 20) return
    update(
      [
        ...rest,
        { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, t, size },
      ].sort((a, b) => a.t - b.t),
    )
  }
  function jump(t) {
    video.current.currentTime = t
    seek(t)
  }
  const active = anchors.find((a) => Math.abs(a.t - time) < 0.08)
  if (failed)
    return (
      <p>
        Anteprima non disponibile. Il motore locale verificherà la durata e cercherà l’atleta
        automaticamente.
      </p>
    )
  return (
    <div className="targetBox">
      <h3>
        <Crosshair size={16} /> {anchors.length ? 'Atleta selezionato' : 'Seleziona l’atleta'}
      </h3>
      <small>
        Tocca il busto. Se ci sono giudici o altri atleti, segna la stessa persona in più istanti.
        Senza punti, la selezione è automatica.
      </small>
      <div
        className="targetFrame"
        style={{ width: 'min(100%, ' + ratio * 35 + 'vh)', aspectRatio: ratio }}
        onClick={mark}
      >
        <video
          muted
          playsInline
          ref={video}
          preload="auto"
          onError={() => fail(true)}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            aspect(v.videoWidth / v.videoHeight)
            if (Number.isFinite(v.duration)) {
              setDuration(v.duration)
              jump(v.duration * 0.5)
            }
          }}
        />
        {active && (
          <i
            style={{
              left: active.x * 100 + '%',
              top: active.y * 100 + '%',
              height: active.size * 100 + '%',
              width: (active.size * 66) / ratio + '%',
            }}
          />
        )}
      </div>
      <div className="rangeRow">
        <span>{stamp(time)}</span>
        <input
          aria-label="Istante di selezione"
          type="range"
          min="0"
          max={duration || 0}
          step=".01"
          value={time}
          onChange={(e) => jump(+e.target.value)}
        />
        <span>{stamp(duration || 0)}</span>
      </div>
      <div className="rangeRow">
        Altezza atleta
        <input
          aria-label="Altezza atleta"
          type="range"
          min=".08"
          max="1"
          step=".01"
          value={active?.size ?? size}
          onChange={(e) => {
            resize(+e.target.value)
            if (active)
              update(anchors.map((a) => (a === active ? { ...a, size: +e.target.value } : a)))
          }}
        />
      </div>
      <div className="marks">
        {anchors.map((a) => (
          <span key={a.t}>
            <button onClick={() => jump(a.t)}>{stamp(a.t)}</button>
            <button
              aria-label={'Rimuovi ' + stamp(a.t)}
              onClick={() => update(anchors.filter((x) => x !== a))}
            >
              <X size={13} />
            </button>
          </span>
        ))}
      </div>
      {anchors.length >= 20 && <small>Hai raggiunto 20 punti. Rimuovine uno per continuare.</small>}
    </div>
  )
}
