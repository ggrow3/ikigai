<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useSoloStore } from '@/application/stores/soloStore';
import { discardCard } from '@/application/useCases/discardCard';
import { keepCard } from '@/application/useCases/keepCard';
import { loadSoloGame } from '@/application/useCases/loadSoloGame';
import { startSoloGame } from '@/application/useCases/startSoloGame';
import type { Circle } from '@/domain/shared/circle';
import SortingScreen from './SortingScreen.vue';
import StartScreen from './StartScreen.vue';

// The solo game. It opens on the start screen (IKI-2-R1) and moves to the table when a game is started or
// continued. The screens only show and ask; every change goes through a use case (IKI-30-R4).
const solo = useSoloStore();
loadSoloGame();
// Coming back from the results goes straight to the table.
const playing = ref(useRoute().query.at === 'table' && solo.game !== null);

const game = computed(() => solo.game);

function start(mode: 'quick' | 'full') {
  startSoloGame(mode);
  playing.value = true;
}
function keep(circles: Circle[]) {
  keepCard(circles);
}
</script>

<template>
  <SortingScreen v-if="playing && game" :position="game.position" :total="game.total" :item="game.current" :kept-in="game.keptIn"
    :kept-cards="game.cards.length" @keep="keep" @discard="discardCard()" />
  <StartScreen v-else :saved-cards="game ? game.cards.length : null" @start="start" @continue="playing = true" />
</template>
