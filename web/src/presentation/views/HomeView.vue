<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/application/stores/appStore';
import AppButton from '../components/AppButton.vue';
import CircleBadge from '../components/CircleBadge.vue';
import { messages } from '../i18n/messages.en';
import { circleTokens } from '../tokens/tokens';

const text = messages.home;
// The gallery belongs to demo mode, so the build for the public address does not offer it (IKI-51-R17).
const app = useAppStore();
const circles = Object.keys(circleTokens) as (keyof typeof circleTokens)[];
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro }}</p>
    <p><RouterLink to="/how-to-play">{{ text.howTo }}</RouterLink></p>
    <ul class="circles">
      <li v-for="circle in circles" :key="circle"><CircleBadge :circle="circle" /></li>
    </ul>
    <div class="choices">
      <article class="panel stack">
        <h2>{{ text.solo.title }}</h2>
        <p>{{ text.solo.text }}</p>
        <p><AppButton kind="primary" to="/solo">{{ text.solo.action }}</AppButton></p>
      </article>
      <article class="panel stack">
        <h2>{{ text.play.title }}</h2>
        <p>{{ text.play.text }}</p>
        <p><AppButton to="/play">{{ text.play.action }}</AppButton></p>
      </article>
      <article class="panel stack">
        <h2>{{ text.print.title }}</h2>
        <p>{{ text.print.text }}</p>
        <p><AppButton to="/print">{{ text.print.action }}</AppButton></p>
      </article>
    </div>
    <p v-if="app.demo" class="small"><RouterLink to="/gallery">{{ text.gallery }}</RouterLink></p>
  </section>
</template>

<style scoped>
.circles { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
.choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-tile) + var(--size-tile)), 1fr)); gap: var(--space-4); }
@media (max-width: 640px) { .choices { grid-template-columns: minmax(0, 1fr); } }
</style>
