import { keepPreviousData, useQuery } from '@tanstack/react-query'
import api from '../lib/api.js'
import { useDebounce } from './useDebounce.js'

/**
 * Live entity search over GET /api/dashboard/search.
 * Mirrors GlobalSearch.vue: 300ms debounce, 2-char minimum.
 */
export function useGlobalSearch(query) {
  const q = (query || '').trim()
  const debounced = useDebounce(q, 300)
  const enabled = debounced.length >= 2

  const { data, isFetching } = useQuery({
    queryKey: ['search', debounced],
    queryFn: () => api.get('/dashboard/search', { params: { q: debounced } }).then((r) => r.data),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })

  return {
    results: data || { players: [], vehicles: [], phones: [], houses: [] },
    loading: enabled && isFetching,
    tooShort: q.length > 0 && q.length < 2,
    active: enabled,
  }
}
