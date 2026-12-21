/** Finds a deal's card, wherever it is on the board now. */
export const cardOf = (id: number) => document.querySelector<HTMLElement>(`[data-deal="${id}"]`)

/** Slides a card from where it was to where it is, so it's clear that it went back. */
export function slideFrom(id: number, from: DOMRect | undefined) {
  const card = cardOf(id)
  if (!card || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const to = card.getBoundingClientRect()
  const [x, y] = [from.left - to.left, from.top - to.top]
  if (Math.hypot(x, y) < 1) return
  card.animate(
    [
      { transform: `translate(${x}px, ${y}px)`, zIndex: 5 },
      { transform: 'none', zIndex: 5 },
    ],
    { duration: 250, easing: 'ease-out' },
  )
}
