/** Sample records were added by nobody, so they say where they came from. */
export const SAMPLE_DATA = 'Sample data'

/** Who added something: their name, or "Sample data" when nobody did. */
export const addedBy = (name: string | null | undefined) => name || SAMPLE_DATA

/** "Dana Reyes" is DR and "dana.reyes" is D: the first and last words' first letters. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}
