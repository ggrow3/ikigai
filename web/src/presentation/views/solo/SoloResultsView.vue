<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { finalCutOf } from '@/application/queries/finalCut';
import { soloResults } from '@/application/queries/soloResults';
import { useSoloStore } from '@/application/stores/soloStore';
import { confirmFinalCut } from '@/application/useCases/confirmFinalCut';
import { eraseSoloGame } from '@/application/useCases/eraseSoloGame';
import { loadSoloGame } from '@/application/useCases/loadSoloGame';
import { refreshSoloGame } from '@/application/useCases/refreshSoloGame';
import FinalCutScreen from './FinalCutScreen.vue';
import ResultsScreen from './ResultsScreen.vue';
import SaveNotice from './SaveNotice.vue';

// The results of the saved solo game. Opened on its own address, so a reload stays on the results. While more
// cards are in all four circles than may stay, the final cut is shown first (IKI-54-R10).
const solo = useSoloStore();
const router = useRouter();
if (!solo.game) {
  loadSoloGame();
  void refreshSoloGame();
}

const results = computed(() => soloResults(solo.game?.cards ?? []));
const cut = computed(() => finalCutOf(solo.game));

function back() {
  void router.push(solo.game ? { path: '/solo', query: { at: 'table' } } : '/solo');
}
function playAgain() {
  eraseSoloGame();
  void router.push('/solo');
}
</script>

<template>
  <SaveNotice />
  <FinalCutScreen v-if="cut" :cut="cut" @confirm="(stays, least) => confirmFinalCut(stays, least)" @back="back" />
  <ResultsScreen v-else :results="results" @back="back" @play-again="playAgain" />
</template>
