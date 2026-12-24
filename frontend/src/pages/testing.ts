import { addedByDana, makeDeal } from '../lib/testing'
import type {
  Activity,
  Contact,
  OpenedContact,
  OpenedDeal,
  OpenedOrganization,
  Organization,
  StageChange,
} from '../lib/types'

/** Records for the pages' tests, shaped as the API sends them. */

export function makeOrganization(fields: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: 'Harbor & Pine Hotels',
    website: 'https://harborandpine.example.com/',
    industry: 'Hospitality',
    notes: 'Four hotels along the coast. Work has to fit around guests.',
    contact_count: 0,
    deal_count: 0,
    open_deal_count: 0,
    open_value: 0,
    ...addedByDana,
    ...fields,
  }
}

export function makeContact(fields: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: 'Maya Okafor',
    email: 'maya@harborandpine.example.com',
    phone: '555 0142',
    job_title: 'Facilities manager',
    status: 'Customer',
    organization_id: 1,
    organization_name: 'Harbor & Pine Hotels',
    activity_count: 0,
    deal_count: 0,
    ...addedByDana,
    ...fields,
  }
}

export const openedOrganization = (
  fields: Partial<OpenedOrganization> = {},
): OpenedOrganization => ({ ...makeOrganization(), contacts: [], deals: [], ...fields })

export const openedContact = (fields: Partial<OpenedContact> = {}): OpenedContact => ({
  ...makeContact(),
  deals: [],
  timeline: [],
  ...fields,
})

export const openedDeal = (fields: Partial<OpenedDeal> = {}): OpenedDeal => ({
  ...makeDeal(),
  timeline: [],
  ...fields,
})

export function makeActivity(fields: Partial<Activity> = {}): Activity {
  return {
    kind: 'activity',
    id: 1,
    type: 'Call',
    description: 'Walked the lobby with Maya',
    at: '2026-12-14T10:30',
    follow_up_date: null,
    next_step: null,
    done: false,
    created_by_name: 'Dana Reyes',
    about: { kind: 'contact', id: 1, name: 'Maya Okafor', organization_name: null },
    ...fields,
  }
}

export function makeStageChange(fields: Partial<StageChange> = {}): StageChange {
  return {
    kind: 'stage',
    id: 1,
    from_stage: 'New',
    to_stage: 'Qualified',
    at: '2026-12-15T09:00',
    can_undo: false,
    about: { kind: 'deal', id: 1, name: 'Lighting controls', organization_name: null },
    ...fields,
  }
}
