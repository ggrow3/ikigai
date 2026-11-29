<script setup lang="ts">
import { voteCategories } from '@/application/queries/room';
import type { VoteCategory, VotingBoardDto } from '@/domain/match/contract';
import AppButton from '../../components/AppButton.vue';
import RegionDots from '../../components/RegionDots.vue';
import { messages } from '../../i18n/messages.en';

// The cards of one board, each with a vote for the funniest and for the most accurate (IKI-21). A card the viewer
// wrote cannot be voted for. It shows the viewer's own votes and never a tally (IKI-21-R7).
defineProps<{ board: VotingBoardDto; host: boolean; nameOf: (playerId: string) => string }>();
const emit = defineEmits<{ vote: [category: VoteCategory, cardId: string]; removeCard: [cardId: string] }>();

const text = messages.room.voting;
</script>

<template>
  <ul class="plain cards">
    <li v-for="card in board.cards" :key="card.cardId" class="panel">
      <!-- An anti card is on the board with the others, and says what it is in words (IKI-60-R9). -->
      <p class="words"><RegionDots :circles="card.circles" />{{ card.text }}<span v-if="card.anti" class="anti">{{ messages.room.anti.tag }}</span></p>
      <p v-if="board.myCardIds.includes(card.cardId)" class="muted small">{{ text.yours }}</p>
      <p v-else-if="card.authorId" class="muted small">{{ messages.room.reveal.by(nameOf(card.authorId)) }}</p>
      <div class="actions">
        <button v-for="category in voteCategories" :key="category" type="button" class="vote" :aria-pressed="board.myVotes[category] === card.cardId"
          :aria-label="text.voteFor(text[category], card.text)" :disabled="board.myCardIds.includes(card.cardId)" @click="emit('vote', category, card.cardId)">
          <span class="tick" aria-hidden="true">✓</span>{{ text[category] }}
        </button>
        <AppButton v-if="host" class="remove" :aria-label="text.removeFor(card.text)" @click="emit('removeCard', card.cardId)">{{ text.remove }}</AppButton>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-3); }
.cards li { display: grid; gap: var(--space-3); align-content: start; }
.words { display: flex; align-items: center; gap: var(--space-2); font-size: var(--type-card); font-weight: 700; overflow-wrap: anywhere; }
.anti { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); border: var(--border-thick) solid var(--colour-ink);
  border-radius: var(--radius-pill); padding: 0 var(--space-2); }
.vote { display: inline-flex; align-items: center; gap: var(--space-2); font: inherit; font-weight: 600; cursor: pointer; color: var(--colour-ink); background: var(--colour-surface);
  border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-2) var(--space-4); }
.vote:hover { border-color: var(--colour-ink); }
.vote .tick { visibility: hidden; font-weight: 800; }
.vote[aria-pressed='true'] { color: var(--colour-surface); background: var(--colour-ink); border-color: var(--colour-ink); }
.vote[aria-pressed='true'] .tick { visibility: visible; }
.vote:disabled { color: var(--colour-muted); background: var(--colour-background); border-style: dashed; cursor: not-allowed; }
.vote:disabled:hover { border-color: var(--colour-line); }
.remove { margin-left: auto; }
</style>
