<script setup lang="ts">
import { RouterLink } from 'vue-router';
import AppButton from '../../components/AppButton.vue';
import { galleryEntries, plannedScreens } from '../../gallery/screens';
import { messages } from '../../i18n/messages.en';

const text = messages.gallery;
const groups = (['Solo', 'Multiplayer'] as const).map((group) => ({ group, screens: plannedScreens.filter((s) => s.group === group) }));
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro }}</p>
    <article class="panel guide">
      <div>
        <h2>{{ text.styleGuide }}</h2>
        <p class="muted">{{ text.styleGuideText }}</p>
      </div>
      <AppButton kind="primary" to="/gallery/style-guide">{{ text.styleGuide }}</AppButton>
    </article>
    <section v-for="{ group, screens } in groups" :key="group" class="stack">
      <h2>{{ text.groups[group] }}</h2>
      <ul class="screens">
        <li v-for="screen in screens" :key="screen.id">
          <RouterLink class="screen" :to="`/gallery/screens/${screen.id}`">
            <span class="title">{{ screen.title }}</span>
            <span class="muted small">{{ screen.tickets.join(', ') }}</span>
            <span class="state small" :class="{ built: galleryEntries[screen.id]?.built }">
              {{ galleryEntries[screen.id]?.built ? text.built : text.planned(screen.slice) }}
            </span>
          </RouterLink>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.guide { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-4); }
.screens { list-style: none; padding: 0; margin-bottom: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
.screen { display: flex; flex-direction: column; gap: var(--space-1); height: 100%; padding: var(--space-4); text-decoration: none; background: var(--colour-surface);
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); transition: border-color var(--motion-fast); }
.screen:hover { border-color: var(--colour-ink); }
.title { font-weight: 600; }
.state { align-self: flex-start; margin-top: var(--space-2); padding: 0 var(--space-2); border: var(--border-thin) dashed var(--colour-muted); border-radius: var(--radius-pill); color: var(--colour-muted); }
.state.built { border-style: solid; border-color: var(--colour-ink); color: var(--colour-ink); }
@media (max-width: 820px) { .screens { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 520px) { .screens { grid-template-columns: minmax(0, 1fr); } }
</style>
