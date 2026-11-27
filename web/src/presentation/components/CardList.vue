<script setup lang="ts">
import type { ResultCard } from '@/domain/reflection/soloResults';
import { messages } from '../i18n/messages.en';

// A list of kept cards. A card the player or a friend wrote says so (IKI-10-R3).
defineProps<{ cards: readonly ResultCard[] }>();
const tags = messages.solo.results.tags;
</script>

<template>
  <ul class="cards">
    <li v-for="card in cards" :key="card.id">
      <span>{{ card.text }}</span>
      <span v-if="card.tag" class="tag">{{ tags[card.tag] }}</span>
    </li>
  </ul>
</template>

<style scoped>
.cards { list-style: none; padding: 0; margin: var(--space-3) 0 0; display: grid; gap: var(--space-2); }
li { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); overflow-wrap: anywhere; break-inside: avoid;
  background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); }
.tag { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); color: var(--colour-muted); white-space: nowrap; }
</style>
