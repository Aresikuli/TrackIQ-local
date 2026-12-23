import React, { useState } from 'react'
import { estimate, dollars } from './cost'

// Server elapsed time and response size from a warm local run of each demo.
// These numbers never stand in for the measurements of an uploaded clip.
const samples = {
  sprint: [
    [4269, 112020],
    [7096, 3308097],
  ],
  start: [
    [4001, 108202],
    [6830, 1880425],
  ],
  jump: [
    [5098, 121834],
    [10028, 3830124],
  ],
}
export function Costs({ clip }) {
  const [volume, setVolume] = useState(1000)
  const [convert, setConvert] = useState(false)
  const example = clip.demo && samples[clip.id]
  const [ms, bytes] = example ? example[Number(convert)] : []
  const stats = example ? { ms, bytes, native: !convert } : clip.stats
  if(stats?.mobile)return <p>Analisi locale · {(stats.ms/1000).toFixed(1)} s · 0 €</p>
  if (!stats) return null
  const { compute, egress, total } = estimate(stats)
  const count = Math.floor(Math.min(1e6, Math.max(0, +volume)))
  return (
    <details className="costs">
      <summary>
        {example ? 'Simula costo cloud' : 'Costo cloud stimato'} · {dollars(total)}
      </summary>
      {stats.reused ? (
        <p>
          Punti e suono già disponibili. Il ricalcolo avviene nel browser e non consuma un’altra
          analisi.
        </p>
      ) : (
        <>
          {example && (
            <>
              <p>
                La demo è gratuita. Questa stima storica precede il tracciamento di più persone. Per
                il costo attuale usa i dati dei caricamenti.
              </p>
              <div className="switch">
                <button
                  className={!convert ? 'on' : ''}
                  aria-pressed={!convert}
                  onClick={() => setConvert(false)}
                >
                  MP4 originale
                </button>
                <button
                  className={convert ? 'on' : ''}
                  aria-pressed={convert}
                  onClick={() => setConvert(true)}
                >
                  Con conversione
                </button>
              </div>
            </>
          )}
          <p>
            {stats.native ? 'MP4 originale' : 'Video convertito'} ·{' '}
            {(stats.ms / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} s sul server ·{' '}
            {(stats.bytes / 1024).toFixed(0)} KiB ricevuti
          </p>
          <div className="costRows">
            <span>Elaborazione e richiesta</span>
            <b>{dollars(compute)}</b>
            <span>Traffico in uscita</span>
            <b>{dollars(egress)}</b>
            <span>Totale per clip</span>
            <b>{dollars(total)}</b>
          </div>
          <label>
            Analisi simili al mese
            <input
              type="number"
              min="0"
              max="1000000"
              step="1"
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
            />
          </label>
          <b>{dollars(count * total)} al mese</b>
          <p>
            Stima in USD su Cloud Run con 2 vCPU, 2 GiB e uscita verso l’Europa. Esclude franchigie,
            tempi di avvio della piattaforma, imposte e costi fissi.{' '}
            {clip.report.provider
              ? 'Tariffa del servizio esterno esclusa.'
              : 'Nessuna API AI a pagamento.'}
          </p>
        </>
      )}
    </details>
  )
}
