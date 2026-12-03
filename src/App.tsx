import { useEffect, useState, type ReactNode } from 'react'
import { camps, type Camp } from './data/camps'
import { groups, groupEvents, registrationStatus } from './event-groups'
import './styles.css'

const checkedDates = camps.map(camp => {
  const value = camp.checked.trim()
  // Both the existing English dates and the researcher's ISO dates are date-only.
  const timestamp = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? Date.parse(`${value}T12:00:00+07:00`)
    : Date.parse(`${value} 12:00:00 GMT+0700`)
  return timestamp
}).filter(Number.isFinite)
const latestUpdated = checkedDates.length
  ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(Math.max(...checkedDates)))
  : 'Unknown'

const headers = ['Name', 'Organizer', 'Type', 'สาย', 'Open date', 'Last submit', 'State', 'Grade level']
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

function countdown(prefix: 'เปิด' | 'ปิด', milliseconds: number) {
  if (milliseconds < DAY) return `${prefix}ใน ${Math.max(1, Math.ceil(milliseconds / HOUR))} ชม.`
  return `${prefix}ใน ${Math.ceil(milliseconds / DAY)} วัน`
}

function getLiveState(camp: Camp, now: number) {
  const status = registrationStatus(camp, now)
  const opens = Date.parse(camp.openAt ?? '')
  const closes = Date.parse(camp.closeAt ?? '')
  if (status === 'closed') return { label: 'ปิดรับแล้ว', className: 'closed' }
  if (status === 'upcoming') return { label: Number.isFinite(opens) && opens > now ? countdown('เปิด', opens - now) : 'ยังไม่เปิดรับ', className: 'unknown' }
  if (status === 'watch') return { label: 'รอตรวจสอบ', className: 'unknown' }
  if (!Number.isFinite(closes)) return { label: 'เปิดรับ · ไม่ทราบวันปิด', className: 'open' }
  const remaining = closes - now
  return { label: countdown('ปิด', remaining), className: remaining <= 7 * DAY ? 'soon' : 'open' }
}

const eventId = (camp: Camp) => `${camp.name}|${camp.organizer}`

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer">{children}<span className="external" aria-hidden="true">↗</span></a>
}

function Details({ camp }: { camp: Camp }) {
  const details: [string, ReactNode][] = [
    ['Description', camp.description], ['Eligibility', camp.eligible], ['Event date', camp.eventDate], ['Location', camp.location],
    ['Team size', camp.team], ['Cost', camp.cost], ['Prize', camp.prize], ['Apply', <ExternalLink href={camp.applyLink}>ตรวจสอบการสมัคร / Registration</ExternalLink>],
    ['Instagram', camp.instagram ? <ExternalLink href={camp.instagram}>Organizer Instagram</ExternalLink> : '—'],
    ['Source / Website', <ExternalLink href={camp.officialWebsite}>อ่านประกาศและแหล่งข้อมูล</ExternalLink>],
    ['Found from', camp.discoverySource], ['Last checked', camp.checked],
  ]
  if (camp.notes) details.push(['Notes', camp.notes])

  return <div className="details"><div className="detail-grid">{details.map(([label, value]) => <div key={label}><span className="detail-label">{label}</span>{value}</div>)}</div></div>
}

function CampItem({ camp, now, expanded, onToggle }: { camp: Camp; now: number; expanded: boolean; onToggle: () => void }) {
  const state = getLiveState(camp, now)
  return <article className={`item${expanded ? ' open' : ''}`}>
    <div className="row">
      <div><button className="name-btn" onClick={onToggle} aria-expanded={expanded}><span className="caret" aria-hidden="true">›</span><span>{camp.name}</span></button></div>
      <div>{camp.organizer}</div><div>{camp.type}</div><div>{camp.fields}</div><div>{camp.open}</div><div>{camp.close}</div><div className={`state ${state.className}`}>{state.label}</div><div>{camp.gradeLevel}</div>
    </div>
    {expanded ? <Details camp={camp} /> : null}
  </article>
}

function CampSection({ id, title, sectionCamps, now, expandedName, onToggle }: { id: string; title: string; sectionCamps: Camp[]; now: number; expandedName: string | null; onToggle: (name: string) => void }) {
  return <section className="camp-section" id={id} aria-labelledby={`${id}-heading`}>
    <h2 id={`${id}-heading`}>{title} <span className="count">{sectionCamps.length}</span></h2>
    {sectionCamps.length ? <div className="table-wrap"><div className="row header">{headers.map(header => <div key={header}>{header}</div>)}</div>
      {sectionCamps.map(camp => <CampItem key={eventId(camp)} camp={camp} now={now} expanded={expandedName === eventId(camp)} onToggle={() => onToggle(eventId(camp))} />)}</div>
      : <p className="empty">ยังไม่มีรายการในหมวดนี้</p>}
  </section>
}

export default function App() {
  const [expandedName, setExpandedName] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [query, setQuery] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const toggle = (name: string) => setExpandedName(current => current === name ? null : name)
  const copyIp = async () => {
    await navigator.clipboard.writeText('2b2t-th.org')
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const needle = query.trim().toLocaleLowerCase()
  const matching = camps.filter(camp => !needle || `${camp.name} ${camp.organizer} ${camp.fields} ${camp.description} ${camp.location}`.toLocaleLowerCase().includes(needle))
  const grouped = groupEvents(matching, now)
  const resultCount = groups.reduce((count, group) => count + grouped[group.id].length, 0)

  return <main>
    <div className="title-row"><div><h1>Camp & Competition List</h1><p className="sub">รวมงานแข่งขันและค่าย เน้นมหาวิทยาลัยไทย</p><p className="sub">Engineering • Computer • AI • Robotics • Hackathon • Science • Business</p><p className="updated">อัปเดตรายการ: {latestUpdated} · วันที่ตรวจสอบแต่ละงานอยู่ในรายละเอียด</p></div><aside className="sponsor" aria-label="Sponsor"><img src="./2b2t-th.png" alt="2b2t-th" /><div><span>Sponsored by</span><strong>2b2t-th</strong><p>IP: <button className="ip-copy" onClick={() => void copyIp()}>2b2t-th.org</button> · 1.21.11–26.2 {copied ? <b className="copied" role="status">Copied!</b> : null}</p></div></aside></div>
    <div className="filters"><label className="search">ค้นหากิจกรรม / มหาวิทยาลัย<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="เช่น มหิดล, UTCC, Robotics" /></label><span role="status">{resultCount} รายการ</span></div>
    <nav className="group-nav" aria-label="หมวดกิจกรรม">{groups.map(({ id, title }) => <a key={id} href={`#${id}`}>{title} <span>{grouped[id].length}</span></a>)}</nav>
    <p className="sub">ค่ายจากมหาวิทยาลัยและหน่วยงานที่รู้จักอยู่ก่อน · ตรวจคุณสมบัติและกำหนดจากประกาศก่อนสมัคร</p>
    {groups.map(({ id, title }) => <CampSection key={id} id={id} title={title} sectionCamps={grouped[id]} now={now} expandedName={expandedName} onToggle={toggle} />)}
  </main>
}
