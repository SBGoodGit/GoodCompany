<script setup lang="ts">
// Dashboard (§11, step B): KPI tiles, contribution to the Community Bank, contracts by status, job overview (client),
// money tiles (contractor: escrow and payouts; client: own deposits only, D12), deadlines, notifications, Community Bank.
const api = useApi()
const me = useMe()
const d = ref<any>(null)
onMounted(async () => { d.value = await api('/api/dashboard') })
const label = (s: string) => s.replaceAll('_', ' ')
const role = computed(() => me.value?.user.role)
const simple = computed(() => role.value === 'mediator' || role.value === 'admin')
const statusSegments = computed(() => {
  const s = d.value?.contracts_by_status ?? {}
  return [
    { label: 'Awaiting funding', value: s.awaiting_funding ?? 0, color: '#f39221' },
    { label: 'Active', value: s.active ?? 0, color: '#5cbdc7' },
    { label: 'In warranty', value: s.in_warranty ?? 0, color: '#3e7bd9' },
    { label: 'Closed', value: s.closed ?? 0, color: '#1f8a4c' },
    { label: 'Ended unfinished', value: s.ended_unfinished ?? 0, color: '#9aa6b2' },
  ]
})
const hasContracts = computed(() => statusSegments.value.some((x) => x.value > 0))
const reserveMax = computed(() => Math.max(1, ...(d.value?.reserve_bars ?? []).map((r: any) => r.balance)))
const nearest = computed(() => (d.value?.kpis.nearest_due ? `Nearest: ${d.value.kpis.nearest_due.slice(0, 10)}` : 'Nothing waiting'))
</script>
<template>
  <div v-if="d">
    <div class="row" style="margin-bottom: 14px"><h2 class="section-title">Welcome, {{ me?.profile.display_name }}</h2><span class="spacer" />
      <span class="small">Your balance: <b>{{ fmtMoney(d.my_simulated_balance) }}</b> <span class="simulated">SIMULATED</span></span></div>

    <div v-if="!simple" class="kpi-grid" data-test="kpis" style="margin-bottom: 16px">
      <UiKpiTile label="Negotiations" icon="⇄" :value="String(d.kpis.negotiations)" sub="Open workspaces" data-test="kpi-negotiations" />
      <UiKpiTile label="Active contracts" icon="▤" color="var(--info)" :value="String(d.kpis.active_contracts)" sub="Awaiting funding, active or in warranty" data-test="kpi-contracts" />
      <UiKpiTile label="Open deadlines" icon="⏱" color="var(--orange)" :value="String(d.kpis.open_deadlines)" :sub="nearest" data-test="kpi-deadlines" />
      <UiKpiTile label="Your contribution to the Community Bank" icon="◈" color="var(--success)" :value="fmtMoney(d.kpis.contribution.contribution)" data-test="kpi-contribution">
        <template #sub>
          <span class="simulated">SIMULATED</span> Your equal share of the platform fees transferred on your {{ d.kpis.contribution.contracts }} finished contract(s) <HelpInfo topic="contribution" />
          <div data-test="kpi-turnover">Turnover through GoodCompany: <b>{{ fmtMoney(d.kpis.contribution.turnover) }}</b></div>
        </template>
      </UiKpiTile>
    </div>

    <div v-if="role === 'mediator'" class="card" data-test="mediator-box">
      <UiCardHead title="Your cases" icon="⚖" link="/mediator" link-label="Open Cases →" />
      <p class="small muted" style="margin: 0">{{ d.kpis.open_deadlines }} case(s) with a deadline waiting for you.</p>
    </div>
    <div v-if="role === 'admin'" class="card" data-test="admin-box">
      <UiCardHead title="Admin" icon="⚙" link="/admin" link-label="Open Admin →" />
      <p class="small muted" style="margin: 0">Settings, Mediators, balances, loans and system jobs.</p>
    </div>

    <div v-if="d.deadlines.length" class="card" data-test="deadlines">
      <UiCardHead title="Deadlines" icon="⏱" />
      <table class="small"><tbody>
        <tr v-for="(x, i) in d.deadlines" :key="i">
          <td><span class="tag" :class="{ orange: x.kind === 'case' }">{{ x.kind === 'case' ? 'case' : 'delivery to respond to' }}</span></td>
          <td><NuxtLink :to="x.kind === 'case' ? (role === 'mediator' ? `/mediator/cases/${x.dispute_id}` : `/disputes/${x.dispute_id}`) : `/contracts/${x.contract_id}`">{{ x.title }}</NuxtLink></td>
          <td v-if="x.due">{{ x.kind === 'case' ? 'mediator period until' : 'response window until' }} {{ x.due.slice(0, 10) }} <span class="muted">({{ countdown(x.due) }})</span></td>
          <td v-else class="muted">waiting for the parties</td>
          <td class="muted">{{ x.deadline ? `payment deadline ${x.deadline.slice(0, 10)}` : '' }}</td>
        </tr>
      </tbody></table>
    </div>

    <div v-if="!simple" class="grid2">
      <div class="card" data-test="status-card">
        <UiCardHead title="Contracts by status" icon="▤" link="/contracts" link-label="Open →" />
        <p v-if="!hasContracts" class="muted small">No contracts yet.</p>
        <UiDonutChart v-else :segments="statusSegments" />
      </div>
      <div v-if="d.jobs" class="card" data-test="jobs-card">
        <UiCardHead title="Your jobs" icon="▧" link="/jobs" link-label="Marketplace →" />
        <div class="small">Open: <b data-test="jobs-open">{{ d.jobs.open }}</b></div>
        <div class="small">Paused (dormant): <b>{{ d.jobs.paused }}</b></div>
        <div class="small">Closed: <b>{{ d.jobs.closed }}</b></div>
        <div class="small">Responses received: <b data-test="jobs-responses">{{ d.jobs.responses }}</b></div>
      </div>
      <div v-if="d.contractor_money" class="card" data-test="contractor-money">
        <UiCardHead title="Your money as contractor" icon="◆" />
        <div class="small">In escrow on your active contracts: <b data-test="money-escrow">{{ fmtMoney(d.contractor_money.in_escrow) }}</b> <span class="simulated">SIMULATED</span></div>
        <div class="small">Paid out to you in total: <b data-test="money-paid">{{ fmtMoney(d.contractor_money.paid_out) }}</b> <span class="simulated">SIMULATED</span></div>
      </div>
      <div v-if="d.client_money" class="card" data-test="client-money">
        <UiCardHead title="Your deposits as client" icon="◆" />
        <div class="small">Deposited into escrow by you: <b data-test="money-deposited">{{ fmtMoney(d.client_money.deposited) }}</b> <span class="simulated">SIMULATED</span></div>
      </div>
    </div>

    <div class="grid2">
      <div class="card" v-if="!simple">
        <UiCardHead title="Negotiations" icon="⇄" link="/goodtrade" link-label="GoodTrade →" />
        <p v-if="!d.workspaces.length" class="muted small">None.</p>
        <div v-for="w in d.workspaces" :key="w.id" class="small"><NuxtLink :to="`/workspaces/${w.id}`">{{ w.title }}</NuxtLink> — {{ label(w.stage) }}</div>
      </div>
      <div class="card" v-if="!simple">
        <UiCardHead title="Contracts" icon="▤" link="/contracts" link-label="All contracts →" />
        <p v-if="!d.contracts.length" class="muted small">None.</p>
        <div v-for="c in d.contracts" :key="c.id" class="small">
          <NuxtLink :to="`/contracts/${c.id}`">{{ c.title }}</NuxtLink> — <span class="tag">{{ label(c.status) }}</span>
          <span v-if="c.my_party === 'contractor' && c.status !== 'awaiting_funding'" class="muted"> · in escrow {{ fmtMoney(Number(c.in_escrow), c.currency) }}</span>
          <span v-if="Number(c.disputed)" class="simulated"> · disputed {{ fmtMoney(Number(c.disputed), c.currency) }}</span>
        </div>
      </div>
      <div class="card" data-test="bank-card">
        <UiCardHead title="Community Bank" icon="◈" link="/community-bank" link-label="Open →" />
        <div class="small" style="margin-bottom: 6px"><span class="simulated">SIMULATED</span> Reserves: <b>{{ fmtMoney(d.community_bank.reserves) }}</b> · Health score: <b>{{ d.community_bank.health_score ?? '—' }}</b></div>
        <div v-for="r in d.reserve_bars" :key="r.type" class="reserve-row">
          <span style="text-transform: capitalize">{{ r.type }}</span>
          <UiProgressBar :value="(r.balance / reserveMax) * 100" />
          <span class="muted">{{ fmtMoney(r.balance) }}</span>
        </div>
        <div v-if="d.community_bank.pending_votes" class="small"><NuxtLink to="/community-bank">{{ d.community_bank.pending_votes }} loan vote(s) waiting for you</NuxtLink></div>
      </div>
      <div class="card">
        <UiCardHead title="Latest notifications" icon="✉" link="/notifications" link-label="All →" />
        <p v-if="!d.notifications.length" class="muted small">No notifications.</p>
        <div v-for="n in d.notifications" :key="n.id" class="small" :style="{ fontWeight: n.read_at ? 'normal' : 'bold' }">
          <NuxtLink v-if="n.link" :to="n.link">{{ n.title }}</NuxtLink><span v-else>{{ n.title }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
