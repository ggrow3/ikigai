<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { normaliseRoomCode } from '@/application/queries/room';
import { useAppStore } from '@/application/stores/appStore';
import { useRoomStore } from '@/application/stores/roomStore';
import { addSimulatedPlayer } from '@/application/useCases/addSimulatedPlayer';
import { castVote } from '@/application/useCases/castVote';
import { enterRoom } from '@/application/useCases/enterRoom';
import { joinRoom } from '@/application/useCases/joinRoom';
import { jumpToPhase } from '@/application/useCases/jumpToPhase';
import { leaveRoom } from '@/application/useCases/leaveRoom';
import { nextReveal } from '@/application/useCases/nextReveal';
import { pauseReveal } from '@/application/useCases/pauseReveal';
import { placeCard } from '@/application/useCases/placeCard';
import { playAgain } from '@/application/useCases/playAgain';
import { removeCard } from '@/application/useCases/removeCard';
import { removePlayer } from '@/application/useCases/removePlayer';
import { saveBoardToSoloGame } from '@/application/useCases/saveBoardToSoloGame';
import { saveIntroductionAnswer } from '@/application/useCases/saveIntroductionAnswer';
import { saveSlot } from '@/application/useCases/saveSlot';
import { setReady } from '@/application/useCases/setReady';
import { startMatch } from '@/application/useCases/startMatch';
import { submitBoard } from '@/application/useCases/submitBoard';
import { updateSettings } from '@/application/useCases/updateSettings';
import AppButton from '../../components/AppButton.vue';
import { messages } from '../../i18n/messages.en';
import BuildingScreen from './BuildingScreen.vue';
import ConnectionNotice from './ConnectionNotice.vue';
import CreateJoinScreen from './CreateJoinScreen.vue';
import DemoPanel from './DemoPanel.vue';
import GalleryVotingScreen from './GalleryVotingScreen.vue';
import LobbyScreen from './LobbyScreen.vue';
import RevealScreen from './RevealScreen.vue';
import ScoresScreen from './ScoresScreen.vue';
import VotingScreen from './VotingScreen.vue';
import WritingScreen from './WritingScreen.vue';

// One address for the whole match (IKI-26-R2, IKI-26-R3). The screen shown follows the phase of the room in the
// store, which is the only place match data comes from (IKI-26-R5). The screens only show and ask; every change
// goes through a use case (IKI-30-R4).
const props = defineProps<{ code: string }>();
const app = useAppStore();
const store = useRoomStore();
const router = useRouter();
const text = messages.room;

const opening = ref(true);
const saved = ref<number | null>(null);
const room = computed(() => (store.room?.code === normaliseRoomCode(props.code) ? store.room : null));

// A player who is not seated in this room is asked for a name (IKI-26-R7).
watch(() => props.code, async (code) => {
  const proper = normaliseRoomCode(code);
  if (proper && proper !== code) return void router.replace(`/room/${proper}`);
  opening.value = true;
  await enterRoom(proper ?? code);
  opening.value = false;
}, { immediate: true });

// A new phase is a new screen: its heading takes the focus so that it is read out (IKI-12-R3).
watch(() => room.value?.phase, async (now, before) => {
  if (now === 'Lobby') saved.value = null;
  if (before === undefined || now === before) return;
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus();
});

// Leaving in the middle of a match asks first. The seat is kept if the player comes back (IKI-26-R8).
onBeforeRouteLeave(() => {
  const phase = room.value?.phase;
  if (!room.value?.me || room.value.closed || !phase || phase === 'Lobby' || phase === 'Scores') return true;
  return globalThis.confirm(text.leaveConfirm);
});

async function leave() {
  await leaveRoom();
  void router.push('/play');
}
</script>

<template>
  <ConnectionNotice />
  <p v-if="opening" role="status">{{ text.opening }}</p>

  <CreateJoinScreen v-else-if="!room" :code="normaliseRoomCode(code) ?? code" :error="store.error" @join="(typed, name) => joinRoom(typed, name)" @how-to="router.push('/how-to-play#friends')" />

  <section v-else-if="!room.me || room.closed" class="stack">
    <h1 tabindex="-1">{{ room.closed ? text.closed : text.removed }}</h1>
    <p v-if="room.closed">{{ room.closed }}</p>
    <div class="actions"><AppButton kind="primary" to="/play">{{ text.backToPlay }}</AppButton></div>
  </section>

  <!-- While the server cannot be reached nothing can be sent, but what has been typed stays (IKI-24-R10). -->
  <fieldset v-else class="phase" :disabled="store.connection !== 'connected'">
    <DemoPanel v-if="app.demo" :phase="room.phase" :can-add="room.phase === 'Lobby' && room.isHost" @add-player="addSimulatedPlayer()" @jump="(phase) => jumpToPhase(phase)" />
    <p v-if="room.me.spectator && (room.phase === 'Writing' || room.phase === 'Building')" class="panel" role="status">{{ text.spectator }}</p>
    <LobbyScreen v-else-if="room.phase === 'Lobby'" :room="room" :error="store.error" @update-settings="(settings) => updateSettings(settings)"
      @remove-player="(id) => removePlayer(id)" @start="startMatch()" @leave="leave" @save-introduction="(questionId, words) => saveIntroductionAnswer(questionId, words)" />
    <WritingScreen v-else-if="room.phase === 'Writing'" :room="room" @save="(slotId, words) => saveSlot(slotId, words)" @ready="(ready) => setReady(ready)" />
    <BuildingScreen v-else-if="room.phase === 'Building'" :room="room" :error="store.error" @place="(cardId, circles) => placeCard(cardId, circles)" @submit="submitBoard()" />
    <GalleryVotingScreen v-else-if="room.phase === 'Voting' && room.gallery" :room="room" :error="store.error" @vote="(category, cardId) => castVote(category, cardId)"
      @remove-card="(cardId) => removeCard(cardId)" />
    <!-- Someone watching a Duo match has no board to give stars on. -->
    <p v-else-if="room.phase === 'Voting' && !room.voting" class="panel" role="status">{{ text.voting.watching }}</p>
    <VotingScreen v-else-if="room.phase === 'Voting'" :room="room" :error="store.error" @vote="(category, cardId) => castVote(category, cardId)" @remove-card="(cardId) => removeCard(cardId)" />
    <RevealScreen v-else-if="room.phase === 'Reveal'" :room="room" @next="nextReveal()" @pause="(paused) => pauseReveal(paused)" @remove-card="(cardId) => removeCard(cardId)" />
    <ScoresScreen v-else :room="room" :saved="saved" @play-again="playAgain()" @save-to-solo="saved = saveBoardToSoloGame()" @leave="leave" />
  </fieldset>
</template>

<style scoped>
.phase { border: 0; margin: 0; padding: 0; min-width: 0; }
</style>
