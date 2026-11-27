<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import CardForm from './CardForm.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// The table: one card with the four circle toggles, and the actions under it (IKI-3 to IKI-6). The card is a
// deck card, a prompt card whose answer becomes a card, or a blank card of the player's own. The screen only
// shows and asks: every change is made by whoever uses it, so that the gallery can show it with sample data.
export interface TableItem {
  kind: 'deck' | 'prompt';
  text: string;
  circle?: Circle;
}

const props = withDefaults(defineProps<{
  /** How many cards have been dealt and dealt with. */
  position: number;
  total: number;
  /** The card on the table, or null once the deck is finished. */
  item: TableItem | null;
  keptIn: Record<Circle, number>;
  keptCards: number;
  /** Whether the player is writing a card of their own on top of the card on the table (IKI-5-R5). */
  own?: boolean;
  /** Whether there is a decision to step back from (IKI-6-R3). */
  canUndo?: boolean;
}>(), { own: false, canUndo: false });
defineEmits<{
  keep: [circles: Circle[]];
  answer: [text: string, circles: Circle[]];
  discard: [];
  writeOwn: [];
  keepOwn: [text: string, circles: Circle[]];
  cancelOwn: [];
  undo: [];
  friendRound: [];
}>();

const text = messages.solo.play;
const circles = Object.keys(circleTokens) as Circle[];
const finished = ref<HTMLElement | null>(null);

// The card forms take the focus themselves. The "deck finished" card has no form, so its heading is given the
// focus here (IKI-12-R3).
async function focusFinished() {
  await nextTick();
  if (!props.item && !props.own) finished.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}
watch(() => [props.position, props.own, props.keptCards], focusFinished);
onMounted(focusFinished);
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

    <CardForm v-if="own" :key="`own-${keptCards}`" :kicker="text.ownKicker" :title="text.ownTitle" :context="text.ownContext"
      :placeholder="text.ownPlaceholder" :discard-label="text.cancel"
      @keep="(chosen, answer) => $emit('keepOwn', answer, chosen)" @discard="$emit('cancelOwn')" />

    <CardForm v-else-if="item?.kind === 'deck'" :key="`deck-${position}-${keptCards}`" :kicker="text.fromDeck" :title="item.text"
      @keep="(chosen) => $emit('keep', chosen)" @discard="$emit('discard')" />

    <CardForm v-else-if="item" :key="`prompt-${position}-${keptCards}`" kicker="" :kicker-circle="item.circle"
      :title="item.text" :context="text.promptContext" :placeholder="text.promptPlaceholder" :preselected="item.circle" :legend="text.promptLegend"
      :discard-label="text.skip" @keep="(chosen, answer) => $emit('answer', answer, chosen)" @discard="$emit('discard')" />

    <div v-else ref="finished">
      <GameCard :kicker="text.finished" :title="text.youKept(keptCards)">
        <p class="muted note">{{ text.finishedText }}</p>
        <div class="actions"><AppButton kind="primary" to="/solo/results">{{ text.seeResults }}</AppButton></div>
      </GameCard>
    </div>

    <div class="under" role="group" :aria-label="text.more">
      <AppButton v-if="!own" @click="$emit('writeOwn')">{{ text.writeOwn }}</AppButton>
      <AppButton @click="$emit('friendRound')">{{ text.friendRound }}</AppButton>
      <AppButton :disabled="!canUndo" @click="$emit('undo')">{{ text.undo }}</AppButton>
      <AppButton v-if="item" to="/solo/results">{{ text.finish }}</AppButton>
    </div>
    <p v-if="item || own" class="keys muted">{{ text.keys }}</p>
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
.note { margin-top: var(--space-3); }
.under { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); }
.keys { text-align: center; font-size: var(--type-small); margin-top: var(--space-4); }
/* A device with no hover has no keyboard to speak of, so the key hints are hidden (IKI-12-R8). */
@media (hover: none) { .keys { display: none; } }
</style>
