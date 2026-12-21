import linkStyles from './links.module.css'

export { linkStyles }

/** Opens in a new tab, and shows the address without the part every address has. */
export const WebsiteLink = ({ address }: { address: string }) => (
  <a href={address} target="_blank" rel="noreferrer" className={linkStyles.quiet}>
    {address.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
  </a>
)

/** An address too long for its line breaks after the @ if it can. */
export function EmailLink({ address }: { address: string }) {
  const [name, ...rest] = address.split('@')
  return (
    <a href={`mailto:${address}`} className={linkStyles.quiet}>
      {name}@<wbr />
      {rest.join('@')}
    </a>
  )
}
