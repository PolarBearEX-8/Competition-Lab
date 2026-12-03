import { test } from 'node:test'
import { deepEqual, equal } from 'node:assert/strict'
import { groupFor, groupEvents } from '../src/event-groups.ts'

const now = Date.parse('2026-12-03T15:00:00+07:00')
const event = (fields = {}) => ({
  name: 'Named event', type: 'Competition', organizer: 'KU', location: 'Bangkok',
  registrationState: 'open', ...fields,
})

test('route local, international and closed competitions to distinct groups', () => {
  equal(groupFor(event(), now), 'domestic')
  equal(groupFor(event({ scope: 'international', location: 'Online', registrationState: 'upcoming' }), now), 'international')
  equal(groupFor(event({ scope: 'international', closeAt: '2026-09-15T10:00:00+07:00' }), now), 'closed')
  equal(groupFor(event({ registrationState: 'closed' }), now), 'closed')
})

test('only named Thai camps qualify and organizers matter more than venues', () => {
  const privateCamp = event({ type: 'Camp', name: 'Private Camp', organizer: 'Independent studio', location: 'Mahidol University, Bangkok', closeAt: '2026-12-04T17:00:00+07:00' })
  const nstda = event({ type: 'Camp', name: 'Science Camp', organizer: 'NSTDA', location: 'Online', closeAt: '2026-12-07T17:00:00+07:00' })
  const unnamed = event({ type: 'Camp', name: 'ค่าย' })
  const overseas = event({ type: 'Camp', scope: 'international', registrationState: 'closed' })
  const unknown = event({ type: 'Camp', organizer: 'Unknown', location: 'Online' })
  const workshop = event({ type: 'Workshop' })
  const groups = groupEvents([privateCamp, nstda, unnamed, overseas, unknown, workshop], now)
  deepEqual(groups.camps, [nstda, privateCamp])
  deepEqual(groups.closed, [])
})

test('closed jobs remain visible beyond seven days and show latest first', () => {
  const old = event({ closeAt: '2026-09-17T18:00:00+07:00' })
  const recent = event({ type: 'Camp', closeAt: '2026-11-22T18:00:00+07:00' })
  deepEqual(groupEvents([old, recent], now).closed, [recent, old])
})
