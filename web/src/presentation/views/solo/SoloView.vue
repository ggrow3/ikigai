<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useSoloStore } from '@/application/stores/soloStore';
import { answerPrompt } from '@/application/useCases/answerPrompt';
import { discardCard } from '@/application/useCases/discardCard';
import {
  addFriendAnswer, beginFriendAnswers, beginReview, cancelFriendRound, discardReviewedCard, endFriendTurn, keepReviewedCard,
  skipFriendQuestion, startFriendRound,
} from '@/application/useCases/friendRound';
import { keepCard } from '@/application/useCases/keepCard';
import { keepOwnCard } from '@/application/useCases/keepOwnCard';
import { loadSoloGame } from '@/application/useCases/loadSoloGame';
import { startSoloGame } from '@/application/useCases/startSoloGame';
import { undoLastCard } from '@/application/useCases/undoLastCard';
import type { Circle } from '@/domain/shared/circle';
import FriendAnswerScreen from './FriendAnswerScreen.vue';
import FriendPassScreen from './FriendPassScreen.vue';
import FriendReviewScreen from './FriendReviewScreen.vue';
import SortingScreen from './SortingScreen.vue';
import StartScreen from './StartScreen.vue';

// The solo game. It opens on the start screen (IKI-2-R1) and moves to the table when a game is started or
// continued. Which screen is shown follows the game's phase, so a reload during a friend round comes back to the
// same screen (IKI-7). The screens only show and ask; every change goes through a use case (IKI-30-R4).
const solo = useSoloStore();
loadSoloGame();
// Coming back from the results goes straight to the table.
const playing = ref(useRoute().query.at === 'table' && solo.game !== null);
// Writing an own card is a moment on the screen, not a part of the saved game (IKI-5-R5).
const own = ref(false);

const game = computed(() => solo.game);

function start(mode: 'quick' | 'full') {
  startSoloGame(mode);
  own.value = false;
  playing.value = true;
}
function keepOwn(text: string, circles: Circle[]) {
  if (keepOwnCard(text, circles) === null) own.value = false;
}
function undo() {
  own.value = false;
  undoLastCard();
}
function friendRound() {
  own.value = false;
  startFriendRound();
}
</script>

<template>
  <StartScreen v-if="!playing || !game" :saved-cards="game ? game.cards.length : null" @start="start" @continue="playing = true" />

  <SortingScreen v-else-if="game.phase === 'play'" :position="game.position" :total="game.total" :item="game.current" :kept-in="game.keptIn"
    :kept-cards="game.cards.length" :own="own" :can-undo="game.canUndo"
    @keep="(circles) => keepCard(circles)" @answer="(text, circles) => answerPrompt(text, circles)" @discard="discardCard()"
    @write-own="own = true" @keep-own="keepOwn" @cancel-own="own = false" @undo="undo" @friend-round="friendRound" />

  <FriendPassScreen v-else-if="game.phase === 'handover'" step="handover" :count="game.friendQueue.length"
    @start="beginFriendAnswers()" @cancel="cancelFriendRound()" />

  <FriendAnswerScreen v-else-if="game.phase === 'friend' && game.friendQueue[0]" :question="game.friendQueue[0].text" :left="game.friendQueue.length"
    @add="(text) => addFriendAnswer(text)" @skip="skipFriendQuestion()" @finish="endFriendTurn()" />

  <FriendPassScreen v-else-if="game.phase === 'handback'" step="handback" :count="game.pending.length" @review="beginReview()" />

  <FriendReviewScreen v-else-if="game.pending[0]" :card="game.pending[0]" :left="game.pending.length"
    @keep="(circles) => keepReviewedCard(circles)" @discard="discardReviewedCard()" />
</template>
