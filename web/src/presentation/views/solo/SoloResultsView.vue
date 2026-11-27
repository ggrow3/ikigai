<script setup lang="ts">
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';
</script>

<template>
  <NotBuiltPanel :title="messages.solo.results.title" :slice="2" :tickets="['IKI-9', 'IKI-10']" back-to="/solo" :back-label="messages.solo.play.newGame" />
</template>
