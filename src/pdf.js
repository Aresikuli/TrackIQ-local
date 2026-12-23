import { jsPDF } from 'jspdf'
import { profile } from './sports'
import { stamp, overall, manualMetrics } from './analysis'
export default function pdf(c) {
  const doc = new jsPDF(),
    r = c.report
  const accent = '#df4713'
  let y = 22
  function line(text, size = 11, bold = false, color = '#22232a') {
    doc
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
    const lines = doc.splitTextToSize(
      String(text).replaceAll('→', '-').replaceAll('–', '-'),
      174,
    )
    if (y + lines.length * size * 0.43 > 280) {
      doc.addPage()
      y = 22
    }
    doc.text(lines, 18, y)
    y += size * 0.43 * lines.length + 1.6
  }
  const heading = (t) => {
    y += 6
    line(t, 14, true, accent)
  }
  line('TrackIQ   /   ' + c.event, 22, true)
  line(
    c.level +
      '    ·    ' +
      (c.demo
        ? 'Demo con dati illustrativi e audio ricostruito'
        : r.provider
          ? 'Analisi multimodale'
          : 'Stime 2D indicative da verificare con il tecnico'),
  )
  heading('Report tecnico     ' + (overall(r) ?? '-') + ' / 100')
  ;(r.phases || profile(c.event).phases).forEach((p, i) =>
    line(stamp(r.times[i]) + '     ' + p + '     ' + (r.scores[i] ?? '-')),
  )
  heading('Correzioni prioritarie')
  r.fixes.forEach(([t, a, b]) => {
    line(stamp(t) + '    ' + a, 11, true)
    line(b, 10)
  })
  heading('Esercizi correttivi')
  r.drills.forEach((d) => line(d.replace('|', '   -   '), 10))
  heading('Metriche')
  ;[...r.metrics, ...manualMetrics(c)].forEach(([a, b]) => line(a + '     ' + b, 10))
  if (c.segment?.b != null) {
    const { a, b } = c.segment
    heading('Intervallo A-B')
    line(
      stamp(a) +
        ' - ' +
        stamp(b) +
        '     ' +
        Math.round((b - a) * 1000) +
        ' ms · ' +
        Math.round((b - a) * c.data.fps) +
        ' frame',
    )
  }
  if (c.extras?.length) {
    heading('Marker')
    c.extras.forEach((m) => line(stamp(m.t) + '    ' + m.name))
  }
  if(window.TrackIQAndroid) return window.TrackIQAndroid.savePdf(doc.output('datauristring').split(',')[1])
  doc.save('TrackIQ-' + c.event + '.pdf')
}
