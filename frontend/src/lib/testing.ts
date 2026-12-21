import type { Deal } from './types'

/** A deal for tests, with only the fields a test cares about. */
export function makeDeal(fields: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: 'Lighting controls',
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage: 'New',
    value: 100,
    probability: 10,
    close_date: '2027-01-08',
    position: 0,
    created_at: '2026-12-01T09:00',
    activity_count: 0,
    ...fields,
  }
}
