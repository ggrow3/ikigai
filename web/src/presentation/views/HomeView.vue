<script setup lang="ts">
import { RouterLink } from 'vue-router';
import AppButton from '../components/AppButton.vue';
import CircleBadge from '../components/CircleBadge.vue';
import { messages } from '../i18n/messages.en';
import { circleTokens } from '../tokens/tokens';

const text = messages.home;
const circles = Object.keys(circleTokens) as (keyof typeof circleTokens)[];
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro }}</p>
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
    </div>
    <p class="small"><RouterLink to="/gallery">{{ text.gallery }}</RouterLink></p>
  </section>
</template>

<style scoped>
.circles { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
.choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
@media (max-width: 640px) { .choices { grid-template-columns: minmax(0, 1fr); } }
</style>
