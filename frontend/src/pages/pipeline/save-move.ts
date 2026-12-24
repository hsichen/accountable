import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, api, isMissing } from '../../lib/api'
import { useRefresh } from '../../lib/queries'
import type { Deal, OpenedDeal } from '../../lib/types'
import { type Move, applyMove, applyUndo } from './move'

/** A refused move or undo means the board is out of date. */
const isOutOfDate = (error: Error) =>
  isMissing(error) || (error instanceof ApiError && error.status === 422)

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
      if (isOutOfDate(error)) void refresh()
    },
  })
  return mutateAsync
}

/** Undoes a deal's newest stage change, after any move still being saved, in the same queue. */
export function useSaveUndo() {
  const client = useQueryClient()
  const refresh = useRefresh()
  const { mutateAsync } = useMutation({
    scope: { id: 'board' },
    mutationFn: (id: number) => api.post<OpenedDeal>(`deals/${id}/undo-move`, undefined),
    onSuccess: (undone) => {
      client.setQueryData<Deal[]>(['deals'], (deals) => deals && applyUndo(deals, undone))
      void refresh()
    },
    onError: (error) => {
      if (isOutOfDate(error)) void refresh()
    },
  })
  return mutateAsync
}
