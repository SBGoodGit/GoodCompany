<script setup lang="ts">
// Disputes overview (step B, backlog item 7): all open and closed cases on the user's contracts, open first.
const api = useApi()
const list = ref<any[]>([])
const ready = ref(false)
onMounted(async () => { list.value = await api('/api/disputes'); ready.value = true })
const label = (s: string) => s.replaceAll('_', ' ')
</script>
<template>
  <div class="card" data-test="disputes-list">
    <p v-if="ready && !list.length" class="muted">No disputes on your contracts.</p>
    <table v-else-if="list.length">
      <thead><tr><th>Contract</th><th>Opened by</th><th>Trigger</th><th>Disputed amount</th><th>Status</th><th>Mediator due</th></tr></thead>
      <tbody><tr v-for="d in list" :key="d.id" data-test="dispute-row">
        <td><NuxtLink :to="`/disputes/${d.id}`">{{ d.title }}</NuxtLink> <span class="muted small">with {{ d.other_party_name }}</span></td>
        <td>{{ d.opened_by }}</td><td>{{ label(d.trigger) }}</td>
        <td><Money :value="Number(d.disputed_amount)" :currency="d.currency" /></td>
        <td><span class="tag" :class="d.is_open ? 'orange' : 'grey'">{{ label(d.status) }}</span></td>
        <td class="small">{{ d.is_open && d.mediator_due_at ? d.mediator_due_at.slice(0, 10) : '—' }}</td>
      </tr></tbody>
    </table>
  </div>
</template>
