<script setup lang="ts">
import { computed } from 'vue';
import { messages } from '../../i18n/messages.en';

// Cut-out vote tokens: for each player one Funniest and one Most accurate (IKI-37-R8). The words are the ones the
// online voting uses (IKI-38-R9).
const props = defineProps<{ count: number }>();

const text = messages.room.voting;
const tokens = computed(() => Array.from({ length: props.count }, (_, index) => (index % 2 === 0 ? text.funniest : text.accurate)));
</script>

<template>
  <section class="page tokens">
    <p class="page-head">{{ messages.print.tokens.title }}</p>
    <div class="grid">
      <span v-for="(token, index) in tokens" :key="index" class="token" :class="index % 2 === 0 ? 'funniest' : 'accurate'">{{ token }}</span>
    </div>
  </section>
</template>

<style scoped>
.tokens { padding: var(--print-margin); }
.page-head { font-size: var(--print-type-head); margin-bottom: var(--print-card-inset); }
.grid { display: grid; grid-template-columns: repeat(4, var(--print-token)); gap: var(--print-card-inset); justify-content: center; }
.token { height: var(--print-token); display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 700; font-size: var(--print-type-small);
  border: var(--print-line) dashed var(--colour-ink); border-radius: var(--radius-pill); padding: var(--print-card-inset); box-sizing: border-box; }
/* The two kinds are told apart by shape as well as by their words. */
.token.accurate { border-radius: var(--radius-control); border-style: solid; }
</style>
