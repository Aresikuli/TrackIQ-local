import React, { useLayoutEffect, useRef, useState } from 'react'
import { renderer } from './avatar'
import { motion } from './motion'
import { Rotate3d } from 'lucide-react'
export default function Scene({ clip, time, mode, alpha, video, playing }) {
  const ref = useRef(),
    canvas = useRef(),
    engine = useRef(),
    drag = useRef()
  const [rotation, rotate] = useState(clip.id === 'jump' ? -0.68 : -0.24)
  const [size, resize] = useState([0, 0])
  const [visible, show] = useState(false)
  const pausedTime = playing ? null : time
  const overlay = mode === 'ghost'
  useLayoutEffect(() => {
    engine.current = renderer(canvas.current)
    const observer = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    )
    observer.observe(ref.current)
    return () => {
      observer.disconnect()
      engine.current.dispose()
    }
  }, [])
  useLayoutEffect(() => {
    let id
    let previous
    function render() {
      const instant = pausedTime ?? video.current.currentTime
      if (instant !== previous) {
        const pose = motion(clip, instant)
        show(Boolean(pose))
        if (pose) engine.current.draw({ w: size[0], h: size[1], motion: pose, mode, rotation })
        previous = instant
      }
      if (playing) id = requestAnimationFrame(render)
    }
    render()
    return () => cancelAnimationFrame(id)
  }, [clip, pausedTime, playing, video, size, mode, rotation])
  return (
    <div ref={ref} className={'modelView ' + mode}>
      {!overlay && (
        <>
          <div className="floorGrid" />
          <div className="shadowDisc" />
          {mode === 'model' && <div className="shadowDisc second" />}
        </>
      )}
      <canvas
        ref={canvas}
        aria-label={overlay ? 'Fantasma sul video' : 'Confronto tridimensionale'}
        style={{ opacity: visible ? (overlay ? alpha : 1) : 0 }}
        onPointerDown={(e) => {
          if (!overlay) {
            drag.current = [e.clientX, rotation]
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onPointerMove={(e) => {
          if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
            rotate(drag.current[1] + (e.clientX - drag.current[0]) * 0.012)
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      {!visible ? (
        <span className="noPose">Posa non rilevata in questo fotogramma</span>
      ) : (
        !overlay && (
          <>
            <div className="modelLabels">
              {mode === 'model' && <span>Il tuo gesto</span>}
              <span>Riferimento</span>
            </div>
            <button className="orbit" title="Ripristina rotazione" onClick={() => rotate(0)}>
              <Rotate3d size={16} /> <span>Trascina per ruotare</span>
            </button>
          </>
        )
      )}
    </div>
  )
}
