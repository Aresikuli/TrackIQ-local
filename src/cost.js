// Scenario on demand, 2 vCPU and 2 GiB reserved for one request at a time.
// Google Cloud Run, pricing per request, Europe-bound internet egress.
export function estimate({ ms, bytes, reused }) {
  if (reused) return { compute: 0, egress: 0, total: 0 }
  const compute = (Math.ceil(ms / 100) / 10) * (2 * 0.000024 + 2 * 0.0000025) + 0.4 / 1e6
  const egress = (bytes / 2 ** 30) * 0.12
  return { compute, egress, total: compute + egress }
}
export const dollars = (n) =>
  n.toLocaleString('it-IT', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: n >= 1 ? 2 : 6,
    maximumFractionDigits: n >= 1 ? 2 : 6,
  })
