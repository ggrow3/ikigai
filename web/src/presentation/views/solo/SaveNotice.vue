<script setup lang="ts">
import { useSoloStore } from '@/application/stores/soloStore';
import { messages } from '../../i18n/messages.en';

// Says, without getting in the way, that the latest cards have not reached the server yet (IKI-11-R4).
const solo = useSoloStore();
</script>

<template>
  <p v-if="solo.saveState === 'unsaved'" class="muted small notice" role="status">{{ messages.solo.saving.unsaved }}</p>
</template>

<style scoped>
.notice { text-align: center; margin-bottom: var(--space-3); }
</style>
