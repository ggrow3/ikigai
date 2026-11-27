<script setup lang="ts">
import { messages } from '../i18n/messages.en';

// Shown on every screen while the client runs without a server (IKI-51-R8).
const text = messages.app;
</script>

<template>
  <span class="demo" :title="text.demoHint">{{ text.demo }}<span class="hint"> — {{ text.demoHint }}</span></span>
</template>

<style scoped>
.demo { font-size: var(--type-small); font-weight: 600; padding: var(--space-1) var(--space-3); border: var(--border-thick) dashed var(--colour-ink);
  border-radius: var(--radius-pill); background: var(--colour-surface); }
.hint { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
