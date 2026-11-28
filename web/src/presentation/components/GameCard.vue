<script setup lang="ts">
// The face-up card on the table: a small label above, the card's words, and whatever goes with it below.
// When the card has a text field, the title is that field's label. A card of a kind shows the kind's shape
// before the label (IKI-53-R23).
import CardKindIcon from './CardKindIcon.vue';
import type { CardKind } from './cardKinds';

defineProps<{ kicker: string; title: string; labelFor?: string; kind?: CardKind }>();
</script>

<template>
  <article class="card">
    <p class="kicker"><CardKindIcon v-if="kind" :kind="kind" /><slot name="kicker" />{{ kicker }}</p>
    <h2 class="title" tabindex="-1"><label v-if="labelFor" :for="labelFor">{{ title }}</label><template v-else>{{ title }}</template></h2>
    <slot />
  </article>
</template>

<style scoped>
.card { background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-card); box-shadow: var(--shadow-card);
  padding: var(--space-5); max-width: var(--size-card); margin: var(--space-5) auto; animation: deal var(--motion-slow) ease-out; }
.kicker { display: flex; align-items: center; gap: var(--space-2); font-size: var(--type-small); font-weight: 700; letter-spacing: var(--type-tracking); text-transform: uppercase; color: var(--colour-muted); }
.title { font-size: var(--type-title); margin-top: var(--space-3); overflow-wrap: anywhere; }
.title:focus { outline: none; }
@keyframes deal { from { opacity: 0; transform: translateY(var(--space-3)) rotate(-1.2deg); } to { opacity: 1; transform: none; } }
</style>
