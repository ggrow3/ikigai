<script setup lang="ts">
import type { Circle } from '@/domain/shared/circle';
import CardForm from './CardForm.vue';
import { messages } from '../../i18n/messages.en';

// The player looks at each card a friend wrote and keeps or discards it (IKI-7-R7). The card shows the question
// that produced it, and starts with that question's circle switched on.
defineProps<{
  card: { text: string; prompt: string; circle: Circle };
  /** How many cards are left to review, this one included. */
  left: number;
}>();
defineEmits<{ keep: [circles: Circle[]]; discard: [] }>();

const text = messages.solo.friend;
</script>

<template>
  <section>
    <h1 class="hidden">{{ text.kicker }}</h1>
    <p class="left muted" role="status">{{ text.toReview(left) }}</p>
    <CardForm :key="`${left}-${card.text}`" kind="friend" :kicker="text.from" :kicker-circle="card.circle" :title="card.text"
      :context="card.prompt ? text.asked(card.prompt) : undefined" :preselected="card.circle"
      @keep="(chosen) => $emit('keep', chosen)" @discard="$emit('discard')" />
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.left { text-align: center; }
</style>
