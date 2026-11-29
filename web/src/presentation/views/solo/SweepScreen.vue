<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import type { SweepTile, SweepView } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import CardKindIcon from '../../components/CardKindIcon.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';
import CardForm from './CardForm.vue';

// The grid of Sweep (IKI-59): 20 tiles, of which three hide a doubt. A tile that is turned puts its card on the
// table, to be sorted with the same card form as any other card; once the card is decided the tile shows how many
// doubts touch it. The screen only shows and asks: every change is made by whoever uses it.
const props = defineProps<{
  view: SweepView;
  /** The card on the table, or null when none is. */
  item: { text: string } | null;
  /** How many tiles are in a row of the grid. */
  columns: number;
}>();
const emit = defineEmits<{ turn: [tile: number]; flag: [tile: number]; keep: [circles: Circle[]]; discard: []; again: [] }>();

const text = messages.solo.sweep;
const notice = ref('');
// With a mouse or a finger there is no F key: this switch makes a press on a tile flag it instead of turning it.
const flagging = ref(false);
const grid = ref<HTMLElement | null>(null);
const ending = ref<HTMLElement | null>(null);

const nameOf = (tile: SweepTile) => text.tile(tile.row, tile.column, text.states[tile.state](tile.number ?? 0, tile.text ?? ''));
const faceDown = (tile: SweepTile) => tile.state === 'down' || tile.state === 'flagged';

function flag(tile: SweepTile) {
  if (!faceDown(tile) || props.view.outcome) return;
  notice.value = '';
  emit('flag', tile.tile);
}
// A press that the game would refuse is not asked for: the screen says why instead (IKI-59-R6, IKI-59-R10).
function press(tile: SweepTile) {
  if (props.view.outcome) return;
  if (flagging.value) return flag(tile);
  if (!faceDown(tile)) return;
  if (props.view.table !== null) notice.value = text.decideFirst;
  else if (tile.state === 'flagged') notice.value = text.flagFirst;
  else {
    notice.value = '';
    emit('turn', tile.tile);
  }
}

// The arrow keys move between the tiles, and F flags the one with the focus (IKI-59-R19).
function onKey(event: KeyboardEvent, tile: SweepTile) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -props.columns, ArrowDown: props.columns };
  const step = steps[event.key];
  if (step !== undefined) {
    event.preventDefault();
    const sideways = Math.abs(step) === 1;
    const next = tile.tile + step;
    if (next < 0 || next >= props.view.tiles.length || (sideways && Math.floor(next / props.columns) !== Math.floor(tile.tile / props.columns))) return;
    grid.value?.querySelectorAll<HTMLElement>('button')[next]?.focus();
  } else if (event.key === 'f' || event.key === 'F') {
    event.preventDefault();
    flag(tile);
  }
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
    <ul class="counts plain">
      <li class="chip">{{ text.doubtsLeft(view.doubtsLeft) }}</li>
      <li class="chip">{{ text.flagged(view.flagged) }}</li>
      <li class="chip">{{ text.kept(view.kept) }}</li>
    </ul>

    <div v-if="view.outcome" ref="ending">
      <GameCard :kicker="view.outcome === 'won' ? text.wonKicker : text.lostKicker" :title="view.outcome === 'lost' ? text.lost : view.clean ? text.clean : text.won">
        <p class="muted note">{{ text.doubtsTurned(view.doubtsTurned) }}</p>
        <p class="muted note">{{ messages.solo.play.youKept(view.kept) }}</p>
        <div class="actions">
          <AppButton kind="primary" to="/solo/results">{{ messages.solo.play.seeResults }}</AppButton>
          <AppButton @click="emit('again')">{{ text.again }}</AppButton>
        </div>
      </GameCard>
    </div>
    <CardForm v-else-if="item && view.table !== null" :key="`tile-${view.table}`" kind="deck" :kicker="text.kicker" :title="item.text"
      @keep="(chosen) => emit('keep', chosen)" @discard="emit('discard')" />
    <p v-else class="how muted">{{ text.howTo }}</p>

    <p class="notice" role="status">{{ notice || (view.loss ? (view.loss.text === null ? text.lostNothing : text.lostCard(view.loss.text)) : '') }}</p>

    <div ref="grid" class="tiles" role="group" :aria-label="text.grid" :style="{ '--columns': columns }">
      <button v-for="tile in view.tiles" :key="tile.tile" type="button" class="tile" :class="tile.state" :aria-label="nameOf(tile)"
        :aria-disabled="!faceDown(tile) || view.outcome !== null ? 'true' : undefined" @click="press(tile)" @keydown="onKey($event, tile)">
        <span v-if="tile.state === 'turned'" class="number">{{ tile.number }}</span>
        <span v-else-if="tile.state === 'doubt'" class="word">{{ text.doubt }}</span>
        <span v-else-if="tile.state === 'flagged'" class="word">{{ text.flag }}</span>
        <span v-else-if="tile.state === 'table'" class="word">{{ text.onTable }}</span>
        <CardKindIcon v-else-if="tile.state === 'shown'" kind="deck" />
        <span v-else class="back" aria-hidden="true">?</span>
      </button>
    </div>

    <!-- A tile is too small for a card's words, so the cards that were never turned are listed under the grid (IKI-59-R12). -->
    <div v-if="view.tiles.some((tile) => tile.state === 'shown')" class="unturned">
      <h2>{{ text.unturned }}</h2>
      <ul class="plain">
        <li v-for="tile in view.tiles.filter((each) => each.state === 'shown')" :key="tile.tile">{{ text.unturnedAt(tile.row, tile.column, tile.text ?? '') }}</li>
      </ul>
    </div>

    <div v-if="!view.outcome" class="under">
      <AppButton :aria-pressed="flagging" @click="flagging = !flagging">{{ flagging ? text.flaggingOn : text.flaggingOff }}</AppButton>
      <span class="muted small">{{ text.keys }}</span>
    </div>
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.counts { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.chip { font-size: var(--type-small); font-weight: 600; background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line);
  border-radius: var(--radius-pill); padding: var(--space-1) var(--space-3); }
.how { max-width: var(--size-card); margin: var(--space-5) auto; text-align: center; }
.note { margin-top: var(--space-2); }
.notice { min-height: var(--space-5); margin-top: var(--space-3); font-weight: 600; text-align: center; }
.tiles { display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); gap: var(--space-2); max-width: var(--size-card); margin: 0 auto; }
.tile { display: flex; align-items: center; justify-content: center; aspect-ratio: 1; min-width: 0; font: inherit; font-weight: 700; color: var(--colour-ink); cursor: pointer;
  background: var(--colour-surface); border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-control); padding: var(--space-1);
  box-shadow: var(--shadow-card); overflow: hidden; }
.tile.turned, .tile.shown { background: var(--colour-background); border: var(--border-thin) dashed var(--colour-line); box-shadow: none; cursor: default; }
.tile.table { background: var(--colour-ink); color: var(--colour-surface); cursor: default; }
.tile.doubt { background: var(--colour-ink); color: var(--colour-surface); border-style: double; cursor: default; }
.tile.flagged { border-style: dashed; }
.number { font-size: var(--type-title); }
.word { font-size: var(--type-small); white-space: nowrap; }
.tile.shown { color: var(--colour-muted); }
.unturned { max-width: var(--size-card); margin: var(--space-5) auto 0; }
.unturned h2 { font-size: var(--type-card); }
.unturned ul { display: grid; gap: var(--space-1); margin-top: var(--space-2); font-size: var(--type-small); color: var(--colour-muted); }
.back { font-size: var(--type-title); color: var(--colour-muted); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.under { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); margin-top: var(--space-5); }
</style>
