import type { Camp } from './data/camps'

export const groups = [
  { id: 'domestic', title: 'งานแข่งในประเทศ' },
  { id: 'international', title: 'งานแข่งต่างประเทศ / นานาชาติ' },
  { id: 'camps', title: 'ค่ายในประเทศไทย' },
  { id: 'closed', title: 'งานที่ปิดแล้ว' },
] as const

type Group = typeof groups[number]['id']
const competition = /competition|hackathon|challenge|olympiad|game jam/i
const campType = /\b(?:boot)?camp\b/i
const thaiInstitute = /มหาวิทยาลัย|มหิดล|ศิริราช|จุฬาฯ|สวทช\.?|ส\.ส\.ท\.|สสท|สอวน|องค์การพิพิธภัณฑ์วิทยาศาสตร์|สถาบันวิจัยดาราศาสตร์|\b(?:cu|ku|mu|tu|nmu|kk[u]|kmitl|kmutt|kmutnb|sut|cmu|psu|nsm|nstda|tpa|narit|nso|buuic|siit)\b|(?:chulalongkorn|kasetsart|mahidol|thammasat|songkla|chiang mai|khon kaen|navamindradhiraj|king mongkut)|siriraj/i
const thaiLocation = /ประเทศไทย|กรุงเทพ|เชียงใหม่|ชลบุรี|ขอนแก่น|นครราชสีมา|นครปฐม|ปทุมธานี|นนทบุรี|สงขลา|หาดใหญ่|\b(?:thailand|bangkok|bangkhen|rangsit|chon buri|hat yai|lop buri|phetkasem)\b/i
const thaiHost = (camp: Camp) => thaiInstitute.test(camp.organizer) || /thai(?:land)?\b|สำนักงาน|โรงเรียน|สมาคม/i.test(camp.organizer)
const trustedHost = (camp: Camp) => thaiInstitute.test(camp.organizer)
const hasName = (camp: Camp) => !/^(?:unknown|unnamed|tba|tbd|n\/a|ไม่มีชื่อ|ไม่ทราบชื่อ|[-—–]|camp|ค่าย)\.?$/i.test(camp.name.trim()) && camp.name.trim().length > 0

export function registrationStatus(camp: Camp, now: number): Camp['registrationState'] {
  if (camp.registrationState === 'closed' || Date.parse(camp.closeAt ?? '') < now) return 'closed'
  if (Date.parse(camp.openAt ?? '') > now) return 'upcoming'
  return camp.registrationState
}

export function groupFor(camp: Camp, now: number): Group | undefined {
  let kind: Exclude<Group, 'closed'>
  if (competition.test(camp.type)) {
    kind = camp.scope === 'international' ? 'international' : 'domestic'
  } else if (campType.test(camp.type) && hasName(camp) && camp.scope !== 'international'
    && (camp.scope === 'domestic' || thaiHost(camp) || thaiLocation.test(camp.location) || thaiInstitute.test(camp.location))) {
    kind = 'camps'
  } else {
    return undefined
  }
  return registrationStatus(camp, now) === 'closed' ? 'closed' : kind
}

const dateOr = (value: string | undefined, fallback: number) => {
  const date = Date.parse(value ?? '')
  return Number.isFinite(date) ? date : fallback
}

export function groupEvents(events: Camp[], now: number): Record<Group, Camp[]> {
  const result: Record<Group, Camp[]> = { domestic: [], international: [], camps: [], closed: [] }
  const statusOrder = { open: 0, upcoming: 1, watch: 2, closed: 3 }
  const deadline = (camp: Camp) => dateOr(camp.closeAt, Number.MAX_SAFE_INTEGER)
  const nameOrder = (a: Camp, b: Camp) => a.name.localeCompare(b.name, 'th')
  const activeOrder = (a: Camp, b: Camp) => statusOrder[registrationStatus(a, now)] - statusOrder[registrationStatus(b, now)] || deadline(a) - deadline(b) || nameOrder(a, b)
  for (const event of events) {
    const group = groupFor(event, now)
    if (group) result[group].push(event)
  }
  result.domestic.sort(activeOrder)
  result.international.sort(activeOrder)
  result.camps.sort((a, b) => Number(trustedHost(b)) - Number(trustedHost(a)) || activeOrder(a, b))
  result.closed.sort((a, b) => dateOr(b.closeAt, 0) - dateOr(a.closeAt, 0) || nameOrder(a, b))
  return result
}
