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
  /** The texts of the two cards of the duel on the table, when there is one (IKI-54-R3). */
  duel?: readonly [string, string] | null;
  /** Whether the card on the table is a discarded card back for a second look (IKI-54-R7). */
  secondLook?: boolean;
}>(), { own: false, canUndo: false, duel: null, secondLook: false });
defineEmits<{
  choose: [pick: 0 | 1];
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
// focus here (IKI-12-R3). So is the heading of a duel, which has two buttons and no form.
async function focusFinished() {
  await nextTick();
  if ((!props.item || props.duel) && !props.own) finished.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}
watch(() => [props.position, props.own, props.keptCards, props.duel], focusFinished);
onMounted(focusFinished);
</script>

<template>
  <section>
    <h1 class="hidden">{{ messages.solo.title }}</h1>
    <div class="top">
      <strong v-if="duel && !own">{{ text.duelOf(position + 1, total) }}</strong>
      <strong v-else>{{ item && !secondLook ? text.cardOf(position + 1, total) : text.allDealt(total) }}</strong>
      <ul class="chips" :aria-label="text.keptIn">
        <li v-for="circle in circles" :key="circle" class="chip">
          <span class="dot" aria-hidden="true" :style="{ background: `var(${cssName(circleTokens[circle].colour)})` }"></span>
          {{ text.short[circle] }} {{ keptIn[circle] }}
        </li>
      </ul>
    </div>
    <progress :max="total" :value="position" :aria-label="text.dealt"></progress>

    <CardForm v-if="own" :key="`own-${keptCards}`" kind="own" :kicker="text.ownKicker" :title="text.ownTitle" :context="text.ownContext"
      :placeholder="text.ownPlaceholder" :discard-label="text.cancel"
      @keep="(chosen, answer) => $emit('keepOwn', answer, chosen)" @discard="$emit('cancelOwn')" />

    <div v-else-if="duel" ref="finished">
      <GameCard kind="duel" :kicker="text.duelKicker" :title="text.duelTitle">
        <p class="muted note">{{ text.duelContext }}</p>
        <div class="duel">
          <button v-for="(card, index) in duel" :key="index" type="button" class="choice" @click="$emit('choose', index === 0 ? 0 : 1)">{{ card }}</button>
        </div>
      </GameCard>
    </div>

    <CardForm v-else-if="item?.kind === 'deck' && secondLook" :key="`look-${keptCards}`" kind="look" :kicker="text.lookKicker" :title="item.text" :context="text.lookContext"
      @keep="(chosen) => $emit('keep', chosen)" @discard="$emit('discard')" />

    <CardForm v-else-if="item?.kind === 'deck'" :key="`deck-${position}-${keptCards}-${item.text}`" kind="deck" :kicker="text.fromDeck" :title="item.text"
      @keep="(chosen) => $emit('keep', chosen)" @discard="$emit('discard')" />

    <CardForm v-else-if="item" :key="`prompt-${position}-${keptCards}`" kind="prompt" kicker="" :kicker-circle="item.circle"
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
    <p v-if="(item && !duel) || own" class="keys muted">{{ text.keys }}</p>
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
.duel { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin-top: var(--space-5); }
.choice { font: inherit; font-size: var(--type-body); font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; cursor: pointer; color: var(--colour-ink);
  background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-card); padding: var(--space-5) var(--space-4);
  transition: border-color var(--motion-fast); }
.choice:hover { border-color: var(--colour-ink); }
@media (max-width: 520px) { .duel { grid-template-columns: minmax(0, 1fr); } }
.under { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); }
.keys { text-align: center; font-size: var(--type-small); margin-top: var(--space-4); }
/* A device with no hover has no keyboard to speak of, so the key hints are hidden (IKI-12-R8). */
@media (hover: none) { .keys { display: none; } }
</style>
