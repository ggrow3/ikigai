<script setup lang="ts">
import type { Refusal } from '@/application/stores/roomStore';
import type { VoteCategory } from '@/domain/match/contract';
import type { RoomView } from '@/domain/match/roomView';
import CountdownTimer from '../../components/CountdownTimer.vue';
import { messages } from '../../i18n/messages.en';
import BoardToVoteOn from './BoardToVoteOn.vue';

// Voting in a large group (IKI-40-R13): every board together under one timer. A player has 3 votes for the
// funniest and 3 for the most accurate to give across them, one of each to a board at most, and a new vote
// beyond those moves the earliest. The server keeps count; this shows what it sent.
defineProps<{ room: RoomView; error: Refusal | null }>();
const emit = defineEmits<{ vote: [category: VoteCategory, cardId: string]; removeCard: [cardId: string] }>();

const text = messages.room.gallery;
</script>

<template>
  <section v-if="room.gallery" class="stack">
    <div class="head">
      <h1 tabindex="-1">{{ text.title }}</h1>
      <CountdownTimer :deadline="room.deadline" />
    </div>
    <p>{{ text.intro }}</p>
    <p v-if="room.votesLeft" class="panel left" role="status">
      {{ text.left(room.votesLeft.funniest, room.votesLeft.accurate) }}
      <template v-if="room.votesLeft.funniest === 0 || room.votesLeft.accurate === 0"> {{ text.moves }}</template>
    </p>
    <p v-if="error" class="alert" role="alert">{{ messages.play.errors[error.errorCode] }}</p>

    <section v-for="board in room.gallery" :key="board.subjectId" class="stack board">
      <h2>{{ text.boardOf(room.nameOf(board.subjectId)) }}</h2>
      <BoardToVoteOn :board="board" :host="room.isHost" :name-of="(id) => room.nameOf(id)" @vote="(category, cardId) => emit('vote', category, cardId)"
        @remove-card="(cardId) => emit('removeCard', cardId)" />
    </section>

    <p v-if="room.gallery[0]" class="muted">{{ text.voted(room.gallery[0].votersDone, room.gallery[0].votersExpected) }}</p>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
.left { font-weight: 600; }
.board { border-top: var(--border-thin) solid var(--colour-line); padding-top: var(--space-4); }
</style>
