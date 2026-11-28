<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';
import { cardTextMax, isCardText } from '@/application/queries/cardText';
import AppButton from '../../components/AppButton.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';

// The friend answers one question at a time (IKI-7-R2). The screen shows the question and how many are left, and
// nothing of the player's own cards.
const props = defineProps<{
  question: string;
  /** How many questions are left, this one included. */
  left: number;
}>();
const emit = defineEmits<{ add: [text: string]; skip: []; finish: [] }>();

const text = messages.solo.friend;
const inputId = useId();
const answer = ref('');
const input = ref<HTMLInputElement | null>(null);
const ready = computed(() => isCardText(answer.value));

// A new question starts with an empty field, which takes the focus (IKI-12-R3).
async function fresh() {
  answer.value = '';
  await nextTick();
  input.value?.focus({ preventScroll: true });
}
watch(() => [props.question, props.left], fresh);
onMounted(fresh);

function add() {
  if (ready.value) emit('add', answer.value);
}
</script>

<template>
  <section>
    <h1 class="hidden">{{ text.kicker }}</h1>
    <p class="left muted" role="status">{{ text.left(left) }}</p>
    <form @submit.prevent="add">
      <GameCard kind="friend" :kicker="text.about" :title="question" :label-for="inputId">
        <input :id="inputId" ref="input" v-model="answer" type="text" class="answer" :maxlength="cardTextMax" autocomplete="off" :placeholder="text.placeholder" />
        <div class="actions">
          <button type="submit" class="add" :disabled="!ready">{{ text.add }}</button>
          <AppButton @click="$emit('skip')">{{ text.skip }}</AppButton>
        </div>
      </GameCard>
    </form>
    <div class="under"><AppButton @click="$emit('finish')">{{ text.finish }}</AppButton></div>
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.left { text-align: center; }
.answer { display: block; width: 100%; font: inherit; color: var(--colour-ink); background: var(--colour-surface); margin-top: var(--space-4);
  border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-3); }
.answer:hover { border-color: var(--colour-ink); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.add { flex: 1; font: inherit; font-weight: 600; cursor: pointer; color: var(--colour-surface); background: var(--colour-ink);
  border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-pill); padding: var(--space-2) var(--space-5); }
.add:disabled { color: var(--colour-muted); background: var(--colour-background); border-color: var(--colour-line); border-style: dashed; cursor: not-allowed; }
.under { display: flex; justify-content: center; }
</style>
