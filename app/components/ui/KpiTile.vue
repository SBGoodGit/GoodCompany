<script setup lang="ts">
// KPI tile (showcase dashboard strip): coloured icon, label, value, and an optional bar (0–100).
withDefaults(defineProps<{ label: string; value: string; icon?: string; color?: string; bar?: number | null; sub?: string }>(), { icon: '◆', color: 'var(--teal)', bar: null, sub: '' })
</script>
<template>
  <div class="card">
    <div class="kpi-top">
      <div class="lbl"><span class="ic" :style="{ background: color }">{{ icon }}</span>{{ label }}</div>
      <div class="kpi-value">{{ value }}</div>
    </div>
    <div v-if="sub || $slots.sub" class="kpi-sub small muted"><slot name="sub">{{ sub }}</slot></div>
    <UiProgressBar v-if="bar !== null" :value="bar" :color="color" />
  </div>
</template>
