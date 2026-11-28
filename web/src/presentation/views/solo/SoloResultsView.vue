<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { soloResults } from '@/application/queries/soloResults';
import { useSoloStore } from '@/application/stores/soloStore';
import { eraseSoloGame } from '@/application/useCases/eraseSoloGame';
import { loadSoloGame } from '@/application/useCases/loadSoloGame';
import { refreshSoloGame } from '@/application/useCases/refreshSoloGame';
import ResultsScreen from './ResultsScreen.vue';
import SaveNotice from './SaveNotice.vue';

// The results of the saved solo game. Opened on its own address, so a reload stays on the results.
const solo = useSoloStore();
const router = useRouter();
if (!solo.game) {
  loadSoloGame();
  void refreshSoloGame();
}

const results = computed(() => soloResults(solo.game?.cards ?? []));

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
  <ResultsScreen :results="results" @back="back" @play-again="playAgain" />
</template>
