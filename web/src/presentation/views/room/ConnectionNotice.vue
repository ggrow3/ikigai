<script setup lang="ts">
import { useRoomStore } from '@/application/stores/roomStore';
import { messages } from '../../i18n/messages.en';

// Says when the server cannot be reached, or is being tried again (IKI-15-R3), and when the server is reached
// but cannot save what the player did (IKI-27-R11).
const store = useRoomStore();
</script>

<template>
  <p v-if="store.connection !== 'connected'" class="alert notice" role="alert">{{ messages.room[store.connection] }}</p>
  <p v-else-if="store.savingTrouble" class="alert notice" role="status">{{ messages.room.savingTrouble }}</p>
</template>

<style scoped>
.notice { margin-bottom: var(--space-4); }
</style>
