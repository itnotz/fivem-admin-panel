import { ref, computed } from 'vue'
import axios from 'axios'
import { useAuth } from './useAuth'

const _perms = ref({})
let _fetched = false
let _inflight = null

async function _fetch() {
  if (_fetched) return
  if (_inflight) return _inflight
  _inflight = axios.get('/api/permissions')
    .then(({ data }) => { _perms.value = data; _fetched = true })
    .catch(() => {})
    .finally(() => { _inflight = null })
  return _inflight
}

if (localStorage.getItem('admin_token')) _fetch()

export function usePerms() {
  const { user } = useAuth()
  const roleDef  = computed(() => _perms.value[user.value?.role] || {})
  const canEdit   = computed(() => !!(roleDef.value.locked || roleDef.value.canEdit))
  const canDelete = computed(() => !!(roleDef.value.locked || roleDef.value.canDelete))
  return { canEdit, canDelete, roleDef, refetchPerms: _fetch }
}
