<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '@/application/stores/appStore';
import { useSoloStore } from '@/application/stores/soloStore';
import { answerPrompt } from '@/application/useCases/answerPrompt';
import { chooseDuelCard } from '@/application/useCases/chooseDuelCard';
import { discardCard } from '@/application/useCases/discardCard';
import { offerSecondLook } from '@/application/useCases/offerSecondLook';
import { exportFileName, exportSoloGame } from '@/application/useCases/exportSoloGame';
import { importSoloGame } from '@/application/useCases/importSoloGame';
import {
  addFriendAnswer, beginFriendAnswers, beginReview, cancelFriendRound, discardReviewedCard, endFriendTurn, keepReviewedCard,
  skipFriendQuestion, startFriendRound,
} from '@/application/useCases/friendRound';
import { keepCard } from '@/application/useCases/keepCard';
import { keepOwnCard } from '@/application/useCases/keepOwnCard';
import { loadSoloGame } from '@/application/useCases/loadSoloGame';
import { refreshSoloGame } from '@/application/useCases/refreshSoloGame';
import { startSoloGame } from '@/application/useCases/startSoloGame';
import { undoLastCard } from '@/application/useCases/undoLastCard';
import { maxSavedGameSize } from '@/application/queries/savedGame';
import { cardsAboard, questionIdea, voyageView } from '@/application/queries/voyage';
import { castOff, decideCard, letGo, putAshore, sailOn, setSail, takeAboard, takeBackAboard, undoDecision, writeCardAboard } from '@/application/useCases/voyage';
import type { Circle } from '@/domain/shared/circle';
import ArrivalScreen from './ArrivalScreen.vue';
import CameBackScreen from './CameBackScreen.vue';
import DockScreen from './DockScreen.vue';
import FriendAnswerScreen from './FriendAnswerScreen.vue';
import FriendPassScreen from './FriendPassScreen.vue';
import FriendReviewScreen from './FriendReviewScreen.vue';
import IslandScreen from './IslandScreen.vue';
import SaveNotice from './SaveNotice.vue';
import SortingScreen from './SortingScreen.vue';
import StartScreen from './StartScreen.vue';

// The solo game. It opens on the start screen (IKI-2-R1) and moves to the table when a game is started or
// continued. Which screen is shown follows the game's phase, so a reload during a friend round comes back to the
// same screen (IKI-7). A voyage is shown by its stage: the dock, an island, the card that came back or the arrival
// (IKI-62). The screens only show and ask; every change goes through a use case (IKI-30-R4).
const solo = useSoloStore();
const app = useAppStore();
const router = useRouter();
loadSoloGame();
// The game saved on the server is asked for too. What the browser has is shown meanwhile (IKI-11-R3).
void refreshSoloGame();
// Coming back from the results goes straight to the table.
const playing = ref(useRoute().query.at === 'table' && solo.game !== null);
// Writing an own card is a moment on the screen, not a part of the saved game (IKI-5-R5).
const own = ref(false);

const game = computed(() => solo.game);
// What to show of a voyage, or null when the game is a Quick or a Full one.
const voyage = computed(() => voyageView(solo.game));
// A prompt shown at the dock as an idea for a card of the player's own. It is a moment on the screen, not a part
// of the saved game (IKI-62-R6).
const idea = ref<string | null>(null);
const duel = computed(() => {
  const pair = solo.game?.duel;
  return pair ? ([pair[0].text, pair[1].text] as const) : null;
});
// When the deck is finished and a card was discarded, one comes back before the "Deck finished" card is shown
// (IKI-54-R7). The game says when it is due; this asks for it at once, so that the finished card is not seen first.
watch(() => solo.game, (now) => { if (now?.secondLookDue) offerSecondLook(); }, { immediate: true, flush: 'sync' });

function start(mode: 'quick' | 'full') {
  startSoloGame(mode);
  own.value = false;
  playing.value = true;
}
function sail() {
  setSail();
  own.value = false;
  idea.value = null;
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

// Export hands the browser a file to download (IKI-11-R7).
function exportGame() {
  const fileText = exportSoloGame();
  if (fileText === null) return;
  const address = URL.createObjectURL(new Blob([fileText], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: address, download: exportFileName });
  link.click();
  URL.revokeObjectURL(address);
}

// Import replaces the game with the one in the file, if it is a saved game (IKI-11-R8, IKI-2-R6).
const importError = ref(false);
async function importGame(file: File) {
  importError.value = !(file.size < maxSavedGameSize && importSoloGame(await file.text()));
}
</script>

<template>
  <SaveNotice />
  <StartScreen v-if="!playing || !game" :saved-cards="game ? game.cards.length : null" :aboard="cardsAboard(game)" :on-server="!app.demo" :import-error="importError"
    @sail="sail" @start="start" @continue="playing = true" @export="exportGame" @import="importGame" @how-to="router.push('/how-to-play#solo')" />

  <DockScreen v-else-if="voyage?.stage === 'dock'" :dock="voyage" :idea="idea" @take="(text) => takeAboard(text)" @ashore="(text) => putAshore(text)"
    @write="(text) => writeCardAboard(text)" @idea="idea = questionIdea(idea)" @cast-off="castOff()" />

  <!-- Each island is a screen of its own, so that it arrives as one and its heading takes the focus (IKI-63-R1). -->
  <IslandScreen v-else-if="voyage?.stage === 'island'" :key="`island-${voyage.island}`" :island="voyage" @decide="(goesIn) => decideCard(goesIn)" @undo="undoDecision()" @sail-on="sailOn()" />

  <CameBackScreen v-else-if="voyage?.stage === 'return'" :card="voyage.card" :circles="voyage.circles" @take="(circles) => takeBackAboard(circles)" @let-go="letGo()" />

  <ArrivalScreen v-else-if="voyage?.stage === 'arrived'" :arrival="voyage" @explore="router.push('/solo/results')" />

  <SortingScreen v-else-if="game.phase === 'play'" :position="game.position" :total="game.total" :item="game.current" :kept-in="game.keptIn"
    :kept-cards="game.cards.length" :own="own" :can-undo="game.canUndo" :duel="duel" :second-look="game.secondLook !== null"
    @choose="(pick) => chooseDuelCard(pick)" @keep="(circles) => keepCard(circles)" @answer="(text, circles) => answerPrompt(text, circles)" @discard="discardCard()"
    @write-own="own = true" @keep-own="keepOwn" @cancel-own="own = false" @undo="undo" @friend-round="friendRound" />

  <FriendPassScreen v-else-if="game.phase === 'handover'" step="handover" :count="game.friendQueue.length"
    @start="beginFriendAnswers()" @cancel="cancelFriendRound()" />

  <FriendAnswerScreen v-else-if="game.phase === 'friend' && game.friendQueue[0]" :question="game.friendQueue[0].text" :left="game.friendQueue.length"
    @add="(text) => addFriendAnswer(text)" @skip="skipFriendQuestion()" @finish="endFriendTurn()" />

  <FriendPassScreen v-else-if="game.phase === 'handback'" step="handback" :count="game.pending.length" @review="beginReview()" />

  <FriendReviewScreen v-else-if="game.pending[0]" :card="game.pending[0]" :left="game.pending.length"
    @keep="(circles) => keepReviewedCard(circles)" @discard="discardReviewedCard()" />
</template>
