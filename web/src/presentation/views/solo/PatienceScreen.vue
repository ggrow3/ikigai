<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { PatienceView } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';
import CardForm from './CardForm.vue';

// The table of Patience (IKI-58): what is left of the four columns, the places left in each circle, the discards
// left, and the five regions that must each hold a card. The card that was taken is sorted with the same card form
// as any other. The screen only shows and asks: every change is made by whoever uses it.
const props = defineProps<{
  view: PatienceView;
  /** The card on the table, or null when none has been taken. */
  item: { text: string } | null;
  keptCards: number;
  canUndo: boolean;
}>();
const emit = defineEmits<{ take: [place: number]; putBack: []; keep: [circles: Circle[]]; discard: []; undo: []; giveUp: []; again: [] }>();

const text = messages.solo.patience;
const circles = Object.keys(circleTokens) as Circle[];
const full = computed(() => circles.filter((circle) => props.view.placesLeft[circle] <= 0));
const notice = ref('');
const asking = ref(false);
const ending = ref<HTMLElement | null>(null);

// A card that is not free is not asked for: the screen says why instead (IKI-58-R6).
function choose(card: { place: number; free: boolean }) {
  notice.value = card.free ? '' : text.notFree;
  if (card.free) emit('take', card.place);
}
function giveUp() {
  asking.value = false;
  emit('giveUp');
}

// When the game ends, the heading of the last card takes the focus so that it is read out (IKI-12-R3).
watch(() => props.view.outcome, async (now) => {
  if (!now) return;
  await nextTick();
  ending.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
});
</script>

<template>
  <section>
    <h1 class="hidden">{{ text.title }}</h1>
    <div class="top">
      <strong>{{ text.turns(view.turns) }}</strong>
      <span>{{ text.discardsLeft(view.discardsLeft) }}</span>
    </div>
    <ul class="places plain" :aria-label="text.placesTitle">
      <li v-for="circle in circles" :key="circle" class="chip" :class="{ none: view.placesLeft[circle] <= 0 }">
        <span class="dot" aria-hidden="true" :style="{ background: `var(${cssName(circleTokens[circle].colour)})` }"></span>{{ text.placesLeft(messages.solo.play.short[circle], view.placesLeft[circle]) }}
      </li>
    </ul>
    <ul class="regions plain" :aria-label="text.regionsTitle">
      <li v-for="region in view.regions" :key="region.key" class="chip" :class="{ filled: region.filled }">{{ text.region(region.name, region.filled) }}</li>
    </ul>

    <div v-if="view.outcome" ref="ending">
      <GameCard :kicker="view.outcome === 'won' ? text.wonKicker : text.lostKicker" :title="view.outcome === 'won' ? text.won(view.turns) : text.lost">
        <p class="muted note">{{ view.outcome === 'won' ? text.wonText : text.lostText(view.emptyRegions) }}</p>
        <p class="muted note">{{ messages.solo.play.youKept(keptCards) }}</p>
        <div class="actions">
          <AppButton kind="primary" to="/solo/results">{{ messages.solo.play.seeResults }}</AppButton>
          <AppButton @click="emit('again')">{{ text.again }}</AppButton>
        </div>
      </GameCard>
    </div>

    <template v-else>
      <CardForm v-if="item && view.table !== null" :key="`taken-${view.table}`" kind="deck" :kicker="text.kicker" :title="item.text"
        :full-circles="full" :discard-disabled="view.discardsLeft <= 0" :back-label="text.putBack"
        @keep="(chosen) => emit('keep', chosen)" @discard="emit('discard')" @back="emit('putBack')" />
      <p v-else class="how muted">{{ text.howTo }}</p>

      <p class="notice" role="status">{{ notice }}</p>
      <div class="columns" role="group" :aria-label="text.columns">
        <ol v-for="(column, index) in view.columns" :key="index" class="column plain" :aria-label="text.column(index + 1)">
          <li v-for="card in column" :key="card.place">
            <button type="button" class="card" :class="{ free: card.free, taken: card.place === view.table }" :aria-pressed="card.place === view.table ? 'true' : undefined"
              @click="choose(card)">{{ card.text }}<span v-if="card.free" class="tag">{{ text.free }}</span></button>
          </li>
        </ol>
      </div>

      <div class="under" role="group" :aria-label="messages.solo.play.more">
        <AppButton :disabled="!canUndo" @click="emit('undo')">{{ messages.solo.play.undo }}</AppButton>
        <AppButton v-if="!asking" @click="asking = true">{{ text.giveUp }}</AppButton>
        <template v-else>
          <span>{{ text.giveUpAsk }}</span>
          <AppButton @click="giveUp">{{ text.giveUpYes }}</AppButton>
          <AppButton @click="asking = false">{{ text.giveUpNo }}</AppButton>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-2) var(--space-4); }
.places, .regions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-3); }
.chip { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--type-small); font-weight: 600; background: var(--colour-surface);
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-1) var(--space-3); }
.chip.none { border-style: dashed; color: var(--colour-muted); }
.chip.filled { border-color: var(--colour-ink); border-width: var(--border-thick); }
.dot { flex: none; width: var(--size-dot); height: var(--size-dot); border-radius: var(--radius-pill); border: var(--border-thin) solid var(--colour-outline); }
.how { max-width: var(--size-card); margin: var(--space-5) auto; text-align: center; }
.note { margin-top: var(--space-2); }
.notice { min-height: var(--space-5); margin-top: var(--space-3); font-weight: 600; text-align: center; }
.columns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-3); align-items: start; }
.column { display: grid; gap: var(--space-2); }
.card { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-1); width: 100%; font: inherit; font-size: var(--type-small); line-height: 1.25;
  text-align: left; overflow-wrap: anywhere; color: var(--colour-muted); background: var(--colour-background); cursor: pointer;
  border: var(--border-thin) dashed var(--colour-line); border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); }
.card.free { color: var(--colour-ink); font-weight: 600; background: var(--colour-surface); border: var(--border-thick) solid var(--colour-ink); box-shadow: var(--shadow-card); }
.card.taken { background: var(--colour-ink); color: var(--colour-surface); }
.tag { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.under { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); margin-top: var(--space-5); }
@media (max-width: 520px) { .columns { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
