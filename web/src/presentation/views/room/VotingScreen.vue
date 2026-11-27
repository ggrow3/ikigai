<script setup lang="ts">
import { voteCategories } from '@/application/queries/room';
import type { Refusal } from '@/application/stores/roomStore';
import type { VoteCategory } from '@/domain/match/contract';
import type { RoomView } from '@/domain/match/roomView';
import AppButton from '../../components/AppButton.vue';
import CountdownTimer from '../../components/CountdownTimer.vue';
import RegionDots from '../../components/RegionDots.vue';
import { messages } from '../../i18n/messages.en';

// One board at a time (IKI-21): the subject's chosen cards with their circles and without authors, and a vote
// for the funniest and for the most accurate. It shows how many players have voted, and never a tally (IKI-21-R7).
defineProps<{ room: RoomView; error: Refusal | null }>();
const emit = defineEmits<{ vote: [category: VoteCategory, cardId: string]; removeCard: [cardId: string] }>();

const text = messages.room.voting;
</script>

<template>
  <section v-if="room.voting" class="stack">
    <div class="head">
      <div>
        <p class="muted small">{{ text.board(room.voting.boardNumber, room.voting.boardCount) }}</p>
        <h1 tabindex="-1">{{ text.title(room.nameOf(room.voting.subjectId)) }}</h1>
      </div>
      <CountdownTimer :deadline="room.deadline" />
    </div>
    <p v-if="room.wroteAllOnBoard" class="panel" role="status">{{ text.wroteAll }}</p>
    <p v-else>{{ text.intro }}</p>
    <p v-if="error" class="alert" role="alert">{{ messages.play.errors[error.errorCode] }}</p>

    <ul class="plain cards">
      <li v-for="card in room.voting.cards" :key="card.cardId" class="panel">
        <p class="words"><RegionDots :circles="card.circles" />{{ card.text }}</p>
        <p v-if="room.voting.myCardIds.includes(card.cardId)" class="muted small">{{ text.yours }}</p>
        <div class="actions">
          <button v-for="category in voteCategories" :key="category" type="button" class="vote" :aria-pressed="room.voting.myVotes[category] === card.cardId"
            :aria-label="text.voteFor(text[category], card.text)" :disabled="room.voting.myCardIds.includes(card.cardId)" @click="emit('vote', category, card.cardId)">
            <span class="tick" aria-hidden="true">✓</span>{{ text[category] }}
          </button>
          <AppButton v-if="room.isHost" class="remove" :aria-label="text.removeFor(card.text)" @click="emit('removeCard', card.cardId)">{{ text.remove }}</AppButton>
        </div>
      </li>
    </ul>

    <p role="status" class="muted">{{ text.voted(room.voting.votersDone, room.voting.votersExpected) }}</p>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-3); }
.cards li { display: grid; gap: var(--space-3); align-content: start; }
.words { display: flex; align-items: center; gap: var(--space-2); font-size: var(--type-card); font-weight: 700; overflow-wrap: anywhere; }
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
