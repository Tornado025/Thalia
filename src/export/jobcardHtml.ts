import type { JobCard } from '../nlp'
import { VEHICLE_LABEL } from '../ui/format'
import { color } from '../ui/theme'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Multi-line field → escaped HTML with line breaks kept. */
const multi = (s: string) => esc(s.trim()).replace(/\n/g, '<br>')

/** Printable job card (A4) for expo-print. Kannada renders with the system Noto Sans Kannada. */
export function jobCardHtml(c: JobCard, createdAt: Date = new Date()): string {
  const vehicle = [VEHICLE_LABEL[c.vehicle.type], c.vehicle.name.trim()].filter(Boolean).join(' · ')
  const facts: [string, string][] = [
    ['Vehicle', vehicle],
    ['Reg. no.', c.vehicle.regNo.trim()],
    ['Customer', c.vehicle.customer.trim()],
    ['Service', c.vehicle.service.trim()],
    ['Date', createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })],
  ]
  const work = c.work.filter((w) => w.text.trim())
  const parts = c.parts.filter((p) => p.name.trim())

  const section = (title: string, body: string) => `<h2>${title}</h2>${body}`
  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: 'Noto Sans Kannada', 'Noto Sans', Roboto, sans-serif; color: ${color.ink}; font-size: 12pt; line-height: 1.5; }
  header { border-bottom: 3px solid ${color.accent}; padding-bottom: 8px; margin-bottom: 14px; }
  h1 { font-size: 20pt; margin: 0; }
  .sub { color: ${color.muted}; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; }
  .facts td { padding: 3px 0; vertical-align: top; }
  .facts td:first-child { color: ${color.muted}; width: 30%; }
  h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: .06em; color: ${color.textSecondary}; margin: 18px 0 6px; }
  p { margin: 0; }
  ul { margin: 0; padding-left: 0; list-style: none; }
  li { padding: 2px 0; }
  .parts th, .parts td { border-bottom: 1px solid ${color.border}; padding: 5px 4px; text-align: left; }
  .parts th { font-size: 10pt; color: ${color.muted}; font-weight: 600; }
  .num { text-align: right !important; width: 18%; }
</style></head>
<body>
<header><h1>Job card</h1><div class="sub">Made with Thalia</div></header>
<table class="facts">${facts.filter(([, v]) => v).map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>
${c.complaint.trim() ? section('Complaint · ದೂರು', `<p>${multi(c.complaint)}</p>`) : ''}
${c.diagnosis.trim() ? section('Diagnosis', `<p>${multi(c.diagnosis)}</p>`) : ''}
${work.length ? section('Work done', `<ul>${work.map((w) => `<li>${w.done ? '☑' : '☐'} ${esc(w.text.trim())}</li>`).join('')}</ul>`) : ''}
${parts.length ? section('Parts', `<table class="parts"><tr><th>Part</th><th class="num">Qty</th><th class="num">Price (₹)</th></tr>${parts.map((p) => `<tr><td>${esc(p.name.trim())}</td><td class="num">${esc(p.qty.trim())}</td><td class="num">${esc(p.price.trim())}</td></tr>`).join('')}</table>`) : ''}
${c.labour.trim() ? section('Labour', `<p>₹${esc(c.labour.trim())}</p>`) : ''}
</body></html>`
}
