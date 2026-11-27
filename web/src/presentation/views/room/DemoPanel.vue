<script setup lang="ts">
import { phases } from '@/application/queries/room';
import type { Phase } from '@/domain/match/contract';
import { messages } from '../../i18n/messages.en';

// Demo mode only (IKI-51-R6, IKI-51-R7): seat a simulated player, or jump the match to any phase with sample data.
defineProps<{ phase: Phase; canAdd: boolean }>();
defineEmits<{ addPlayer: []; jump: [phase: Phase] }>();
const text = messages.room.demo;
</script>

<template>
  <aside class="demo no-print" :aria-label="text.title">
    <p><strong>{{ text.title }}</strong> <span class="muted small">{{ text.note }}</span></p>
    <div class="row">
      <button type="button" :disabled="!canAdd" @click="$emit('addPlayer')">{{ text.add }}</button>
      <span class="muted small">{{ text.jump }}</span>
      <button v-for="p in phases" :key="p" type="button" :aria-pressed="p === phase" @click="$emit('jump', p)">{{ messages.room.phases[p] }}</button>
    </div>
  </aside>
</template>

<style scoped>
.demo { border: var(--border-thick) dashed var(--colour-ink); border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); margin-bottom: var(--space-5); background: var(--colour-surface); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); margin-top: var(--space-2); }
button { font: inherit; font-size: var(--type-small); color: var(--colour-ink); background: var(--colour-surface); cursor: pointer;
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-1) var(--space-3); }
button:hover { border-color: var(--colour-ink); }
button[aria-pressed='true'] { font-weight: 700; border-color: var(--colour-ink); box-shadow: inset 0 0 0 var(--border-thin) var(--colour-ink); }
button:disabled { color: var(--colour-muted); border-style: dashed; cursor: not-allowed; }
</style>
