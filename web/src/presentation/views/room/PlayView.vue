<script setup lang="ts">
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';
</script>

<template>
  <NotBuiltPanel :title="messages.play.title" :slice="4" :tickets="['IKI-17']" back-to="/" :back-label="messages.notBuilt.home" />
</template>
