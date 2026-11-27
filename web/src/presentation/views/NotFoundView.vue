<script setup lang="ts">
import AppButton from '../components/AppButton.vue';
import { messages } from '../i18n/messages.en';

const text = messages.notFound;
</script>

<template>
  <section class="stack narrow">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p><AppButton kind="primary" to="/">{{ text.home }}</AppButton></p>
  </section>
</template>
