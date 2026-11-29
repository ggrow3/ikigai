<script setup lang="ts">
import { nextTick, watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import { useAppStore } from './application/stores/appStore';
import DemoMarker from './presentation/components/DemoMarker.vue';
import { messages } from './presentation/i18n/messages.en';

const app = useAppStore();
const route = useRoute();
const text = messages.app;

// When a new screen is shown, focus moves to its main heading (IKI-12-R3). A move to another part of the same page
// is not a new screen. Where the address names a part of the page, taking the focus does not scroll away from it
// (IKI-61-R9).
watch(() => route.fullPath, async (now, before) => {
  if (before === undefined || now.split('#')[0] === before.split('#')[0]) return;
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: route.hash !== '' });
});
</script>

<template>
  <a class="skip no-print" href="#content">{{ text.skip }}</a>
  <header class="bar no-print">
    <RouterLink class="name" to="/">{{ text.name }}</RouterLink>
    <nav :aria-label="text.navLabel">
      <RouterLink to="/">{{ text.nav.home }}</RouterLink>
      <RouterLink to="/solo">{{ text.nav.solo }}</RouterLink>
      <RouterLink to="/play">{{ text.nav.play }}</RouterLink>
      <RouterLink to="/how-to-play">{{ text.nav.howTo }}</RouterLink>
      <RouterLink v-if="app.demo" to="/gallery">{{ text.nav.gallery }}</RouterLink>
    </nav>
    <DemoMarker v-if="app.demo" />
  </header>
  <main id="content">
    <RouterView />
  </main>
</template>

<style scoped>
.skip { position: absolute; left: var(--space-2); top: var(--space-2); padding: var(--space-2) var(--space-3); background: var(--colour-surface);
  border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-control); transform: translateY(-200%); }
.skip:focus { transform: none; }
.bar { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2) var(--space-5); max-width: var(--size-page); margin: 0 auto;
  padding: var(--space-3) var(--space-4); border-bottom: var(--border-thin) solid var(--colour-line); }
.name { font-weight: 700; font-size: var(--type-card); text-decoration: none; }
nav { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); flex: 1; }
nav a { text-decoration: none; padding: var(--space-1) 0; border-bottom: var(--border-thick) solid transparent; }
nav a:hover { border-bottom-color: var(--colour-line); }
nav a.router-link-exact-active { font-weight: 600; border-bottom-color: var(--colour-ink); }
main { max-width: var(--size-page); margin: 0 auto; padding: var(--space-5) var(--space-4) var(--space-6); }
</style>
