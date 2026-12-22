import type { Picked } from '../lib/validate'

/** Only the fields that are different from how the form started. */
export function changedFields<Values extends object>(
  initial: Values,
  values: Values,
): (keyof Values)[] {
  return (Object.keys(values) as (keyof Values)[]).filter(
    (field) => JSON.stringify(values[field]) !== JSON.stringify(initial[field]),
  )
}

/** A link as the API takes it: an id, or the name of a record to add. */
export const link = (kind: 'organization' | 'contact', { id, text, isNew }: Picked) =>
  isNew ? { [`new_${kind}_name`]: text.trim() } : { [`${kind}_id`]: id }
