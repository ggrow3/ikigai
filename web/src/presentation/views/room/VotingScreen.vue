<script setup lang="ts">
import type { Refusal } from '@/application/stores/roomStore';
import type { VoteCategory } from '@/domain/match/contract';
import type { RoomView } from '@/domain/match/roomView';
import CountdownTimer from '../../components/CountdownTimer.vue';
import { messages } from '../../i18n/messages.en';
import BoardToVoteOn from './BoardToVoteOn.vue';

// One board at a time (IKI-21): the subject's chosen cards with their circles and without authors, and a vote
// for the funniest and for the most accurate. It shows how many players have voted, and never a tally (IKI-21-R7).
// In Duo the board is the player's own, the votes are stars, and the author is known (IKI-40-R8).
defineProps<{ room: RoomView; error: Refusal | null }>();
const emit = defineEmits<{ vote: [category: VoteCategory, cardId: string]; removeCard: [cardId: string] }>();

const text = messages.room.voting;
</script>

<template>
  <section v-if="room.voting" class="stack">
    <div class="head">
      <div v-if="room.votingOwnBoard">
        <h1 tabindex="-1">{{ text.duoTitle }}</h1>
      </div>
      <div v-else>
        <p class="muted small">{{ text.board(room.voting.boardNumber, room.voting.boardCount) }}</p>
        <h1 tabindex="-1">{{ text.title(room.nameOf(room.voting.subjectId)) }}</h1>
      </div>
      <CountdownTimer :deadline="room.deadline" />
    </div>
    <p v-if="room.wroteAllOnBoard" class="panel" role="status">{{ text.wroteAll }}</p>
    <p v-else>{{ room.votingOwnBoard ? text.duoIntro : text.intro }}</p>
    <p v-if="error" class="alert" role="alert">{{ messages.play.errors[error.errorCode] }}</p>

    <BoardToVoteOn :board="room.voting" :host="room.isHost" :name-of="(id) => room.nameOf(id)" @vote="(category, cardId) => emit('vote', category, cardId)"
      @remove-card="(cardId) => emit('removeCard', cardId)" />

    <p role="status" class="muted">{{ (room.votingOwnBoard ? text.duoVoted : text.voted)(room.voting.votersDone, room.voting.votersExpected) }}</p>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
</style>
