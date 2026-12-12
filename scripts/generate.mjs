// Builds every SVG on the profile. Run: GH_TOKEN=$(gh auth token) node scripts/generate.mjs
// --static redraws only the header and project tiles (no token needed).
import { readFileSync, writeFileSync } from 'node:fs'

const USER = 'Gitax18'
const WEEKS = 13
const INK = '#1A1B3A'
const MUTED = '#5B5E7A'
const RULE = '#E6E8F2'
const RAMP = ['#F1F2F8', '#FFF3B0', '#FFD23F', '#FF9F1C', '#E5446D']
const BARS = ['#3D8BFF', '#FFC400', '#2FD08C', '#E5446D', '#8A63F0']
const MARKUP = new Set(['HTML', 'CSS', 'SCSS', 'Jupyter Notebook', 'TeX', 'MDX', 'Makefile'])

const file = (path) => new URL(path, import.meta.url)
const font = [400, 700]
  .map((w) => `@font-face{font-family:B;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(file(`fonts/bricolage-${w}.b64.txt`), 'utf8').trim()}) format('woff2')}`)
  .join('')

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const text = (x, y, size, body, { bold, fill = INK, anchor } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${bold ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(body)}</text>`
const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra}/>`
const panel = (w, h) => rect(1, 1, w - 2, h - 2, '#FFFFFF', 20, ` stroke="${RULE}" stroke-width="2"`)

function save(name, w, h, label, body) {
  writeFileSync(
    file(`../assets/${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><style>${font}text{font-family:B,system-ui,sans-serif}</style>${body}</svg>\n`,
  )
}

function staticArt() {
  save('header', 840, 110, `${USER}: Gitanshu Sankhla, Go backend and AI developer`,
    panel(840, 110) +
      text(32, 70, 42, 'Gitanshu Sankhla', { bold: true }) +
      text(808, 66, 22, 'Go backend and AI developer', { fill: MUTED, anchor: 'end' }))

  const tiles = [
    { name: 'readmely', fill: '#7CC8FF', lines: ['Paste a repo link. Get a', 'README, diagrams and', 'context for AI tools.'], big: '3', noteX: 56, note: ['outputs from', 'one repo link'], stack: 'Go, Python, Next.js, Postgres' },
    { name: 'tally', fill: '#FFD23F', lines: ['Web analytics you host', 'yourself. No cookies,', 'no stored IP addresses.'], big: '807', noteX: 112, note: ['bytes of tracking', 'script, gzipped'], stack: 'Go, Postgres, Next.js' },
    { name: 'trackcode', fill: '#5EE6A8', lines: ['One DSA problem a day', 'with friends, on a shared', 'streak board.'], big: '5 min', noteX: 178, note: ['between checks', 'for new solves'], stack: 'Next.js, TypeScript, Postgres' },
    { name: 'portfolio', fill: '#C9B6FF', lines: ['My experience and', 'projects, with screens and', 'a way to reach me.'], big: 'gitanshu.me', bigSize: 50, note: [], stack: 'React, Vite' },
  ]
  for (const t of tiles) {
    save(`project-${t.name}`, 400, 340, `${t.name}: ${t.lines.join(' ')} ${[t.big, ...t.note].join(' ')}. ${t.stack}.`,
      rect(0, 0, 400, 340, t.fill, 24) +
        text(30, 62, 44, t.name, { bold: true }) +
        t.lines.map((l, i) => text(30, 108 + i * 32, 25, l)).join('') +
        text(30, 260, t.bigSize ?? 66, t.big, { bold: true }) +
        t.note.map((l, i) => text(46 + t.noteX, 236 + i * 24, 19, l)).join('') +
        rect(30, 282, 340, 2, INK, 1, ' opacity="0.25"') +
        text(30, 314, 21, t.stack))
  }

  for (const [name, label, fill] of [['portfolio', 'gitanshu.me', '#6D4AE0'], ['linkedin', 'LinkedIn', '#0A66C2']])
    save(`button-${name}`, 200, 52, label, rect(0, 0, 200, 52, fill, 26) + text(100, 34, 21, label, { bold: true, fill: '#FFFFFF', anchor: 'middle' }))
}

async function github(query, variables) {
  const token = process.env.GH_TOKEN
  if (!token) throw new Error('Set GH_TOKEN (or pass --static)')
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json))
  return json.data.user
}

const DAY = 864e5
const iso = (d) => d.toISOString().slice(0, 10)
const month = (date) => new Date(date).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
const pretty = (date) => `${month(date)} ${Number(date.slice(8))}`
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

async function activity() {
  const now = new Date()
  const today = Date.parse(iso(now))
  const from = new Date(today - (now.getUTCDay() + (WEEKS - 1) * 7) * DAY)
  const u = await github(
    `query($user:String!,$from:DateTime!,$to:DateTime!){user(login:$user){
      contributionsCollection(from:$from,to:$to){
        totalCommitContributions totalPullRequestContributions
        contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
      repositories(ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,first:100,orderBy:{field:PUSHED_AT,direction:DESC}){
        nodes{pushedAt languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`,
    { user: USER, from: from.toISOString(), to: now.toISOString() },
  )
  const c = u.contributionsCollection
  const weeks = c.contributionCalendar.weeks
  const days = weeks.flatMap((w) => w.contributionDays)
  const total = c.contributionCalendar.totalContributions

  let longest = 0
  let run = 0
  for (const d of days) {
    run = d.contributionCount ? run + 1 : 0
    longest = Math.max(longest, run)
  }
  const active = days.filter((d) => d.contributionCount)
  const best = active.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a), { contributionCount: 0, date: days[0].date })

  // Quartiles of the active days, so one huge day doesn't wash out the rest.
  const sorted = active.map((d) => d.contributionCount).sort((a, b) => a - b)
  const cuts = [0.25, 0.5, 0.75].map((q) => sorted[Math.floor(q * (sorted.length - 1))] ?? 0)
  const level = (n) => (n === 0 ? 0 : 1 + cuts.filter((cut) => n > cut).length)

  const CELL = 26
  const STEP = 31
  const X = 70
  const Y = 96
  let grid = ''
  let lastLabel = -3
  weeks.forEach((w, i) => {
    const first = w.contributionDays[0].date
    const starts = w.contributionDays.find((d) => d.date.endsWith('-01'))
    const label = i === 0 ? first : starts?.date
    if (label && i - lastLabel > 2) {
      grid += text(X + i * STEP, Y - 10, 15, month(label), { fill: MUTED })
      lastLabel = i
    }
    for (const d of w.contributionDays) {
      const row = new Date(d.date).getUTCDay()
      grid += `<rect x="${X + i * STEP}" y="${Y + row * STEP}" width="${CELL}" height="${CELL}" rx="6" fill="${RAMP[level(d.contributionCount)]}"><title>${d.date}: ${d.contributionCount}</title></rect>`
    }
  })
  for (const [row, name] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) grid += text(30, Y + row * STEP + 19, 15, name, { fill: MUTED })

  const legendY = Y + 7 * STEP + 8
  const legend =
    text(X, legendY + 15, 15, 'Less', { fill: MUTED }) +
    RAMP.map((fill, i) => rect(X + 40 + i * 23, legendY + 2, 17, 17, fill, 4)).join('') +
    text(X + 40 + 5 * 23 + 4, legendY + 15, 15, 'More', { fill: MUTED })

  const SIDE = 540
  const side =
    text(SIDE, 146, 76, total, { bold: true }) +
    text(SIDE, 176, 20, 'contributions', { fill: MUTED }) +
    text(SIDE, 238, 32, plural(active.length, 'day'), { bold: true }) +
    text(SIDE, 263, 18, 'with activity', { fill: MUTED }) +
    text(SIDE, 310, 32, best.contributionCount, { bold: true }) +
    text(SIDE, 335, 18, `on the busiest day, ${pretty(best.date)}`, { fill: MUTED })

  save('heatmap', 840, 370, `${total} contributions on GitHub in the last 3 months, on ${active.length} days`,
    panel(840, 370) + text(30, 48, 26, 'Last 3 months', { bold: true }) +
      text(810, 48, 18, `${pretty(days[0].date)} to ${pretty(days.at(-1).date)}`, { fill: MUTED, anchor: 'end' }) +
      grid + legend + side)

  const stats = [
    [c.totalCommitContributions, 'commits'],
    [c.totalPullRequestContributions, 'pull requests'],
    [plural(longest, 'day'), 'longest streak'],
  ]
  const cutoff = today - 365 * DAY
  const bytes = {}
  for (const repo of u.repositories.nodes) {
    if (Date.parse(repo.pushedAt) < cutoff) continue
    for (const e of repo.languages.edges)
      if (!MARKUP.has(e.node.name)) bytes[e.node.name] = (bytes[e.node.name] ?? 0) + e.size
  }
  const top = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const sum = top.reduce((s, [, n]) => s + n, 0)

  let x = 30
  let keyX = 30
  let bar = ''
  let key = ''
  top.forEach(([name, n], i) => {
    const w = (n / sum) * 780
    const share = `${name} ${Math.round((n / sum) * 100)}%`
    bar += rect(x, 178, w, 20, BARS[i])
    key += rect(keyX, 216, 14, 14, BARS[i], 4) + text(keyX + 22, 229, 17, share)
    x += w
    keyX += 22 + share.length * 9 + 28
  })

  save('stats', 840, 260, `Last 3 months: ${stats.map(([v, l]) => `${v} ${l}`).join(', ')}`,
    panel(840, 260) +
      stats.map(([v, l], i) => text(30 + i * 270, 74, 48, v, { bold: true }) + text(30 + i * 270, 102, 18, l, { fill: MUTED })).join('') +
      rect(30, 126, 780, 2, RULE) +
      text(30, 160, 18, 'Languages in public repos pushed this year', { fill: MUTED }) +
      `<clipPath id="bar">${rect(30, 178, 780, 20, '#000', 10)}</clipPath><g clip-path="url(#bar)">${bar}</g>` + key)

  console.log({ total, commits: c.totalCommitContributions, prs: c.totalPullRequestContributions, longest, activeDays: active.length, weeks: weeks.length, from: days[0].date, to: days.at(-1).date })
}

staticArt()
if (!process.argv.includes('--static')) await activity()
