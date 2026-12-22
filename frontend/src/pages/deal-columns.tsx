import { Link } from 'react-router'
import type { Column } from '../components/data-table'
import { CloseDate, StageLabel } from '../components/labels'
import { lateLabel, shortDate } from '../lib/dates'
import { isLate } from '../lib/figures'
import { money, percent } from '../lib/format'
import { STAGES } from '../lib/stages'
import type { Deal } from '../lib/types'
import { linkStyles } from './links'

export const dealColumns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '21%',
    value: (deal) => deal.name,
    show: (deal) => (
      <Link to={`/deals/${deal.id}`} className={linkStyles.name}>
        {deal.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    width: '18%',
    value: (deal) => deal.organization_name,
    show: (deal) => (
      <Link to={`/organizations/${deal.organization_id}`} className={linkStyles.quiet}>
        {deal.organization_name}
      </Link>
    ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    width: '14%',
    value: (deal) => deal.contact_name,
    show: (deal) => (
      <Link to={`/contacts/${deal.contact_id}`} className={linkStyles.quiet}>
        {deal.contact_name}
      </Link>
    ),
  },
  {
    id: 'stage',
    header: 'Stage',
    width: '12%',
    value: (deal) => STAGES.indexOf(deal.stage),
    text: (deal) => deal.stage,
    show: (deal) => <StageLabel stage={deal.stage} />,
    thenBy: 'close_date',
  },
  {
    id: 'value',
    header: 'Value',
    width: '11%',
    number: true,
    value: (deal) => deal.value,
    text: (deal) => money(deal.value),
  },
  {
    id: 'probability',
    header: 'Probability',
    width: '9%',
    number: true,
    value: (deal) => deal.probability,
    text: (deal) => percent(deal.probability),
  },
  {
    id: 'close_date',
    header: 'Close date',
    width: '15%',
    value: (deal) => deal.close_date,
    text: (deal) =>
      `${shortDate(deal.close_date)} ${isLate(deal) ? lateLabel(deal.close_date) : ''}`,
    show: (deal) => <CloseDate deal={deal} />,
  },
]
