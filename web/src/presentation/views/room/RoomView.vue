<script setup lang="ts">
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';

// One address for the whole match; the screen shown will follow the room's phase (IKI-26-R3).
defineProps<{ code: string }>();
</script>

<template>
  <NotBuiltPanel :title="messages.room.title(code)" :slice="4" :tickets="['IKI-17', 'IKI-18', 'IKI-26']" back-to="/" :back-label="messages.notBuilt.home" />
</template>
