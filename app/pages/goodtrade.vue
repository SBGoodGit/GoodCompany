<script setup lang="ts">
// GoodTrade hub (step B): running negotiations with their stage, running contracts with escrow status,
// an escrow donut (funded / still to fund — the client sees only own deposits, never supplier payments), links.
const api = useApi()
const ws = ref<any[]>([])
const cs = ref<any[]>([])
const ds = ref<any[]>([])
const ready = ref(false)
onMounted(async () => {
  ;[ws.value, cs.value, ds.value] = await Promise.all([api('/api/workspaces'), api('/api/contracts'), api('/api/disputes')])
  ready.value = true
})
const STAGES = ['introduction', 'technical_intake', 'terms', 'quote', 'contract_preview']
const label = (s: string) => s.replaceAll('_', ' ')
const openWs = computed(() => ws.value.filter((w) => w.stage !== 'closed'))
const running = computed(() => cs.value.filter((c) => ['awaiting_funding', 'active', 'completed'].includes(c.status)))
const escrowLabel = (c: any) => (c.status === 'awaiting_funding' ? 'awaiting funding' : c.status === 'completed' ? 'in warranty' : 'funded')
const funded = computed(() => running.value.filter((c) => c.status !== 'awaiting_funding').reduce((a, c) => a + Number(c.deposited) - Number(c.surplus), 0))
const toFund = computed(() => running.value.filter((c) => c.status === 'awaiting_funding').reduce((a, c) => a + Number(c.total_amount ?? 0), 0))
const segments = computed(() => [
  { label: 'Funded', value: funded.value, color: '#5cbdc7' },
  { label: 'Still to fund', value: toFund.value, color: '#f39221' },
])
const openCases = computed(() => ds.value.filter((d) => d.is_open).length)
</script>
<template>
  <div v-if="ready">
    <div class="grid2">
      <div class="card" data-test="hub-workspaces">
        <UiCardHead title="Open workspaces" icon="⇄" link="/workspaces" link-label="All workspaces →" />
        <p v-if="!openWs.length" class="muted small">No open negotiations. Contractors open one by responding to a job.</p>
        <div v-for="w in openWs" :key="w.id" style="margin-bottom: 8px">
          <div class="row"><b class="small">{{ w.job_title }}</b><span class="muted small">with {{ w.other_party_name }}</span><span class="spacer" />
            <NuxtLink :to="`/workspaces/${w.id}`" class="btn small secondary">Continue</NuxtLink></div>
          <UiStageStepper :stages="STAGES.map(label)" :current="STAGES.indexOf(w.stage)" />
        </div>
      </div>
      <div class="card" data-test="hub-contracts">
        <UiCardHead title="Active contracts" icon="▤" link="/contracts" link-label="All contracts →" />
        <p v-if="!running.length" class="muted small">No running contracts.</p>
        <div v-for="c in running" :key="c.id" class="small" style="margin-bottom: 6px">
          <NuxtLink :to="`/contracts/${c.id}`">{{ c.job_title }}</NuxtLink>
          <span class="tag" style="margin-left: 8px">{{ label(c.status) }}</span> <span class="tag grey">escrow: {{ escrowLabel(c) }}</span>
        </div>
      </div>
    </div>
    <div class="grid2">
      <div class="card" data-test="hub-escrow">
        <UiCardHead title="Escrow over your active contracts" icon="◆" />
        <p class="small"><span class="simulated">SIMULATED</span> <span class="muted">Your own deposits; payments to suppliers are not part of this chart.</span></p>
        <p v-if="funded + toFund === 0" class="muted small">Nothing to show yet.</p>
        <UiDonutChart v-else :segments="segments" />
      </div>
      <div class="card" data-test="hub-links">
        <UiCardHead title="Cases and history" icon="!" />
        <div class="small"><NuxtLink to="/disputes" data-test="hub-disputes">Disputes</NuxtLink> — <b>{{ openCases }}</b> open case(s)</div>
        <div class="small" style="margin-top: 6px"><NuxtLink to="/history" data-test="hub-history">History</NuxtLink> — finished negotiations, contracts and disputes</div>
      </div>
    </div>
  </div>
</template>
