<script setup lang="ts">
import type { ResultCard } from '@/domain/reflection/soloResults';
import { messages } from '../i18n/messages.en';
import CardKindIcon from './CardKindIcon.vue';
import { kindOfTag } from './cardKinds';

// A list of kept cards. A card the player or a friend wrote says so (IKI-10-R3), and each card shows the shape
// of who wrote it (IKI-53-R24).
defineProps<{ cards: readonly ResultCard[] }>();
const tags = messages.solo.results.tags;
</script>

<template>
  <ul class="cards">
    <li v-for="card in cards" :key="card.id">
      <span class="words"><CardKindIcon :kind="kindOfTag(card.tag)" /><span>{{ card.text }}</span></span>
      <span v-if="card.tag" class="tag">{{ tags[card.tag] }}</span>
    </li>
  </ul>
</template>

<style scoped>
.cards { list-style: none; padding: 0; margin: var(--space-3) 0 0; display: grid; gap: var(--space-2); }
li { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); overflow-wrap: anywhere; break-inside: avoid;
  background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); }
.words { display: flex; align-items: center; gap: var(--space-2); min-width: 0; color: var(--colour-ink); }
.words :deep(.shape) { color: var(--colour-muted); }
.tag { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); color: var(--colour-muted); white-space: nowrap; }
</style>
