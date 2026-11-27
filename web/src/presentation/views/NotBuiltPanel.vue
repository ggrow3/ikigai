<script setup lang="ts">
import AppButton from '../components/AppButton.vue';
import { messages } from '../i18n/messages.en';

// Stands in for a screen that a later delivery slice builds (IKI-51).
defineProps<{ title: string; slice: number; tickets: string[]; backTo: string; backLabel: string }>();
const text = messages.notBuilt;
</script>

<template>
  <section class="stack narrow">
    <h1 tabindex="-1">{{ text.title(title) }}</h1>
    <p>{{ text.text(slice) }}</p>
    <p class="muted small">{{ text.tickets }} {{ tickets.join(', ') }}</p>
    <p><AppButton kind="primary" :to="backTo">{{ backLabel }}</AppButton></p>
  </section>
</template>
