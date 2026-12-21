import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, api, isMissing } from '../../lib/api'
import { useRefresh } from '../../lib/queries'
import type { Deal, OpenedDeal } from '../../lib/types'
import { type Move, applyMove } from './move'

/** Saves moves one at a time and in order, so two quick drags can't cross. */
export function useSaveMove() {
  const client = useQueryClient()
  const refresh = useRefresh()
  const { mutateAsync } = useMutation({
    scope: { id: 'board' },
    mutationFn: ({ id, ...to }: Move) => api.post<OpenedDeal>(`deals/${id}/move`, to),
    onSuccess: (_, move) => {
      // The loaded deals take the change now, so the card has its place while they refresh.
      client.setQueryData<Deal[]>(['deals'], (deals) => deals && applyMove(deals, move))
      void refresh()
    },
    onError: (error) => {
      // A refused move means the board is out of date.
      if (isMissing(error) || (error instanceof ApiError && error.status === 422)) void refresh()
    },
  })
  return mutateAsync
}
