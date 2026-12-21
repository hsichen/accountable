import type { OpenStage, Stage } from './stages'

export type Status = 'Lead' | 'Qualified' | 'Customer'
export type ActivityType = 'Note' | 'Call' | 'Email'

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  deal_count: number
  open_deal_count: number
  open_value: number
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization_id: number | null
  organization_name: string | null
  activity_count: number
  deal_count: number
}

/** Days are "2026-12-18" and times are "2026-12-18T10:45", in this computer's time. */
export type Deal = {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: Stage
  value: number
  probability: number
  close_date: string
  position: number
  created_at: string
  activity_count: number
}

export type About = {
  kind: 'contact' | 'deal'
  id: number
  name: string
  organization_name: string | null
}

export type Activity = {
  kind: 'activity'
  id: number
  type: ActivityType
  description: string
  at: string
  follow_up_date: string | null
  next_step: string | null
  done: boolean
  about: About
}

export type StageChange = {
  kind: 'stage'
  id: number
  from_stage: Stage
  to_stage: Stage
  at: string
  about: About
}

export type TimelineEntry = Activity | StageChange

export type OpenedOrganization = Organization & { contacts: Contact[]; deals: Deal[] }
export type OpenedContact = Contact & { deals: Deal[]; timeline: TimelineEntry[] }
export type OpenedDeal = Deal & { timeline: TimelineEntry[] }

export type FunnelStep = {
  stage: OpenStage | 'Won'
  value: number
  deals: number
  open: number
  lost: number
}

export type FollowUp = { activity_id: number; text: string; due: string; about: About }

export type Month = { month: string; revenue: number; deals: number }

export type Dashboard = {
  open_pipeline: number
  expected_revenue: number
  months: Month[]
  funnel: FunnelStep[]
  follow_ups: FollowUp[]
  recent: TimelineEntry[]
}
