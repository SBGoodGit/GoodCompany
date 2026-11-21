<script setup lang="ts">
// History (step B, backlog item 6): finished workspaces, closed and unfinished contracts, settled or withdrawn disputes.
const api = useApi()
const rows = ref<any[]>([])
const ready = ref(false)
onMounted(async () => { rows.value = (await api('/api/history')).rows; ready.value = true })
const f = reactive({ type: '', role: '', period: '', status: '', q: '' })
const label = (s: string) => s.replaceAll('_', ' ')
const TYPE = { workspace: 'negotiation', contract: 'contract', dispute: 'dispute' } as Record<string, string>
const statuses = computed(() => [...new Set(rows.value.map((r) => r.status))].sort())
const shown = computed(() => {
  const since = f.period ? Date.now() - Number(f.period) * 86_400_000 : 0
  const q = f.q.trim().toLowerCase()
  return rows.value.filter((r) => (!f.type || r.type === f.type) && (!f.role || r.my_party === f.role) && (!f.status || r.status === f.status)
    && (!since || +new Date(r.at) >= since) && (!q || String(r.title ?? '').toLowerCase().includes(q)))
})
</script>
<template>
  <div>
    <div class="card" data-test="history">
      <div class="filters">
        <div><label for="h-type">Type</label><select id="h-type" v-model="f.type" data-test="filter-type"><option value="">All</option><option value="workspace">Negotiations</option><option value="contract">Contracts</option><option value="dispute">Disputes</option></select></div>
        <div><label for="h-role">Your role</label><select id="h-role" v-model="f.role" data-test="filter-role"><option value="">Both</option><option value="client">Client</option><option value="contractor">Contractor</option></select></div>
        <div><label for="h-period">Period</label><select id="h-period" v-model="f.period" data-test="filter-period"><option value="">Any time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select></div>
        <div><label for="h-status">Status</label><select id="h-status" v-model="f.status" data-test="filter-status"><option value="">All</option><option v-for="s in statuses" :key="s" :value="s">{{ label(s) }}</option></select></div>
        <div><label for="h-q">Search job title</label><input id="h-q" v-model="f.q" placeholder="Title" data-test="filter-q"></div>
      </div>
      <p v-if="ready && !rows.length" class="muted">Nothing finished yet.</p>
      <p v-else-if="ready && !shown.length" class="muted">Nothing matches these filters.</p>
      <table v-else-if="shown.length">
        <thead><tr><th>Type</th><th>Job</th><th>With</th><th>You are</th><th>Status</th><th>When</th></tr></thead>
        <tbody><tr v-for="r in shown" :key="r.type + r.id" data-test="history-row">
          <td><span class="tag grey">{{ TYPE[r.type] }}</span></td>
          <td><NuxtLink :to="r.link">{{ r.title }}</NuxtLink><span v-if="r.type === 'contract'" class="small muted"> · estimate as reference on the contract page</span></td>
          <td>{{ r.other_party_name }}</td><td>{{ r.my_party }}</td>
          <td><span class="tag">{{ label(r.status) }}</span></td>
          <td class="small">{{ new Date(r.at).toLocaleDateString() }}</td>
        </tr></tbody>
      </table>
    </div>
  </div>
</template>
