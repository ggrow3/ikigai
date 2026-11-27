<script setup lang="ts">
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';
</script>

<template>
  <NotBuiltPanel :title="messages.solo.title" :slice="1" :tickets="['IKI-2', 'IKI-3', 'IKI-4', 'IKI-8']" back-to="/" :back-label="messages.notBuilt.home" />
</template>
