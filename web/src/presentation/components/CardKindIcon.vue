<script setup lang="ts">
import type { CardKind } from './cardKinds';

// The shape of one kind of card (IKI-53-R23): a stack of cards for the deck, a speech bubble with a question
// mark for a prompt, a pencil for a card of the player's own, a person for a friend, two cards side by side for
// a duel and an eye for a second look. It is drawn in the colour of the text around it and is never the only
// sign of the kind: the words beside it name the kind, so a screen reader passes over it.
defineProps<{ kind: CardKind }>();
</script>

<template>
  <svg class="shape" viewBox="0 0 24 24" aria-hidden="true" focusable="false" :data-card-kind="kind">
    <template v-if="kind === 'deck'">
      <path d="M8 3h10a2 2 0 012 2v12h-2V5H8z" />
      <path d="M6 7h8a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V9a2 2 0 012-2z" />
    </template>
    <path v-else-if="kind === 'prompt'" fill-rule="evenodd"
      d="M4 2h16a2 2 0 012 2v11a2 2 0 01-2 2h-8l-5 5v-5H4a2 2 0 01-2-2V4a2 2 0 012-2zM9 5v2h4v1h-2v3h2V10h2V5zM11 12v2h2v-2z" />
    <template v-else-if="kind === 'own'">
      <path d="M4 20l1-5L15 5l4 4L9 19z" />
      <path d="M16.500 3.500l1-1a1.500 1.500 0 012 0l2 2a1.500 1.500 0 010 2l-1 1z" />
    </template>
    <template v-else-if="kind === 'friend'">
      <path d="M12 3a4.500 4.500 0 110 9 4.500 4.500 0 010-9z" />
      <path d="M3 21c0-4 4-7 9-7s9 3 9 7z" />
    </template>
    <path v-else-if="kind === 'duel'" fill-rule="evenodd"
      d="M3 4h7a1 1 0 011 1v14a1 1 0 01-1 1H3a1 1 0 01-1-1V5a1 1 0 011-1zM14 4h7a1 1 0 011 1v14a1 1 0 01-1 1h-7a1 1 0 01-1-1V5a1 1 0 011-1zM15 6v12h5V6z" />
    <path v-else fill-rule="evenodd"
      d="M1 12c2.500-4.500 6.500-7 11-7s8.500 2.500 11 7c-2.500 4.500-6.500 7-11 7s-8.500-2.500-11-7zM12 8a4 4 0 100 8 4 4 0 000-8zM12 10.500a1.500 1.500 0 110 3 1.500 1.500 0 010-3z" />
  </svg>
</template>

<style scoped>
.shape { width: var(--size-icon); height: var(--size-icon); flex: none; fill: currentColor; }
</style>
