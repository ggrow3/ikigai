<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import CircleBadge from '../../components/CircleBadge.vue';
import CircleToggles from '../../components/CircleToggles.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// One card on the table with the four circle toggles (IKI-3, IKI-4). It only shows and asks: keeping and
// discarding are done by whoever uses it, so that the gallery can show it with sample data.
export interface TableItem {
  kind: 'deck' | 'prompt';
  text: string;
  circle?: Circle;
}

const props = defineProps<{
  /** How many cards have been dealt and dealt with. */
  position: number;
  total: number;
  /** The card on the table, or null once the deck is finished. */
  item: TableItem | null;
  keptIn: Record<Circle, number>;
  keptCards: number;
}>();
const emit = defineEmits<{ keep: [circles: Circle[]]; discard: [] }>();

const text = messages.solo.play;
const circles = Object.keys(circleTokens) as Circle[];
const chosen = ref<Circle[]>([]);
const table = ref<HTMLElement | null>(null);

// A new card starts with every circle off (IKI-4-R1), and takes the focus so that it is read out (IKI-12-R3).
async function focusCard() {
  await nextTick();
  table.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}
watch(() => props.position, () => {
  chosen.value = [];
  void focusCard();
});
onMounted(focusCard);

function keep() {
  if (chosen.value.length > 0) emit('keep', chosen.value);
}
</script>

<template>
  <section>
    <h1 class="hidden">{{ messages.solo.title }}</h1>
    <div class="top">
      <strong>{{ item ? text.cardOf(position + 1, total) : text.allDealt(total) }}</strong>
      <ul class="chips" :aria-label="text.keptIn">
        <li v-for="circle in circles" :key="circle" class="chip">
          <span class="dot" aria-hidden="true" :style="{ background: `var(${cssName(circleTokens[circle].colour)})` }"></span>
          {{ text.short[circle] }} {{ keptIn[circle] }}
        </li>
      </ul>
    </div>
    <progress :max="total" :value="position" :aria-label="text.dealt"></progress>

    <div ref="table">
      <form v-if="item?.kind === 'deck'" :key="`deck-${position}`" @submit.prevent="keep">
        <GameCard :kicker="text.fromDeck" :title="item.text">
          <CircleToggles v-model="chosen" :legend="text.whichCircles" />
          <div class="actions">
            <button type="submit" class="keep" :disabled="chosen.length === 0">{{ text.keep }}</button>
            <AppButton @click="$emit('discard')">{{ text.discard }}</AppButton>
          </div>
          <p class="hint" role="status">{{ chosen.length === 0 ? text.chooseOne : '' }}</p>
        </GameCard>
      </form>

      <GameCard v-else-if="item" :key="`prompt-${position}`" :kicker="''" :title="item.text">
        <template #kicker><CircleBadge v-if="item.circle" :circle="item.circle" /></template>
        <p class="muted note">{{ text.promptNote }}</p>
        <div class="actions"><AppButton kind="primary" @click="$emit('discard')">{{ text.skip }}</AppButton></div>
      </GameCard>

      <GameCard v-else :kicker="text.finished" :title="text.youKept(keptCards)">
        <p class="muted note">{{ text.finishedText }}</p>
        <div class="actions"><AppButton kind="primary" to="/solo/results">{{ text.seeResults }}</AppButton></div>
      </GameCard>
    </div>
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2) var(--space-4); }
.chips { display: flex; flex-wrap: wrap; gap: var(--space-2); list-style: none; margin: 0; padding: 0; }
.chip { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--type-small); padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
  background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-pill); }
.dot { flex: none; width: var(--size-dot); height: var(--size-dot); border-radius: var(--radius-pill); border: var(--border-thin) solid var(--colour-outline); }
progress { display: block; width: 100%; height: var(--size-progress); margin-top: var(--space-3); appearance: none; border: 0; border-radius: var(--radius-pill); overflow: hidden; background: var(--colour-line); }
progress::-webkit-progress-bar { background: var(--colour-line); }
progress::-webkit-progress-value { background: var(--colour-ink); }
progress::-moz-progress-bar { background: var(--colour-ink); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.keep { flex: 1; font: inherit; font-weight: 600; cursor: pointer; color: var(--colour-surface); background: var(--colour-ink);
  border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-pill); padding: var(--space-2) var(--space-5); }
.keep:disabled { color: var(--colour-muted); background: var(--colour-background); border-color: var(--colour-line); border-style: dashed; cursor: not-allowed; }
.hint { font-size: var(--type-small); color: var(--colour-muted); margin-top: var(--space-3); min-height: var(--space-5); }
.note { margin-top: var(--space-3); }
</style>
