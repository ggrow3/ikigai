<script setup lang="ts">
import { RouterLink } from 'vue-router';

// A button, or a link that looks like one when it has somewhere to go.
// Each screen has one primary action (IKI-53-R11); every other action is quiet.
withDefaults(defineProps<{ kind?: 'primary' | 'quiet'; to?: string; disabled?: boolean }>(), { kind: 'quiet', disabled: false });
</script>

<template>
  <RouterLink v-if="to && !disabled" :to="to" class="button" :class="kind"><slot /></RouterLink>
  <button v-else type="button" class="button" :class="kind" :disabled="disabled"><slot /></button>
</template>

<style scoped>
.button { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); font: inherit; font-weight: 600; text-decoration: none;
  color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-pill);
  padding: var(--space-2) var(--space-5); cursor: pointer; transition: border-color var(--motion-fast); }
.button:hover { border-color: var(--colour-ink); }
.primary { background: var(--colour-ink); color: var(--colour-surface); border-color: var(--colour-ink); }
.button:disabled { color: var(--colour-muted); background: var(--colour-background); border-color: var(--colour-line); border-style: dashed; cursor: not-allowed; }
</style>
