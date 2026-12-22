import type { About } from '../../lib/types'

export const aboutPath = ({ kind, id }: About) => `/${kind}s/${id}`

/** Joel Friedman, Vantry Logistics */
export const aboutText = ({ name, organization_name }: About) =>
  [name, organization_name].filter(Boolean).join(', ')
