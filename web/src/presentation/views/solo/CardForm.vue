<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { cardTextMax, isCardText } from '@/application/queries/cardText';
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../../i18n/messages.en';
import { circleTokens } from '../../tokens/tokens';
import CircleBadge from '../../components/CircleBadge.vue';
import CircleToggles from '../../components/CircleToggles.vue';
import GameCard from '../../components/GameCard.vue';
import type { CardKind } from '../../components/cardKinds';

// One card on the table with the four circle toggles, and a text field when the card is written by the player
// (IKI-4, IKI-5, IKI-7). It only shows and asks: whoever uses it keeps or discards the card. A new card is a new
// CardForm, so each one starts clean and takes the focus (IKI-12-R3).
const props = withDefaults(defineProps<{
  kicker: string;
  /** The kind of card, whose shape is shown before the kicker (IKI-53-R23). */
  kind?: CardKind;
  /** A circle shown beside the kicker. */
  kickerCircle?: Circle;
  title: string;
  /** A line under the title. */
  context?: string;
  /** Set when the player writes the card's text. */
  placeholder?: string;
  /** A circle that starts switched on. It can be turned off. */
  preselected?: Circle;
  legend?: string;
  discardLabel?: string;
}>(), { legend: messages.solo.play.whichCircles, discardLabel: messages.solo.play.discard });
const emit = defineEmits<{ keep: [circles: Circle[], text: string]; discard: [] }>();

const text = messages.solo.play;
const order = Object.keys(circleTokens) as Circle[];
const inputId = useId();
const written = computed(() => props.placeholder !== undefined);
const chosen = ref<Circle[]>(props.preselected ? [props.preselected] : []);
const answer = ref('');
const root = ref<HTMLElement | null>(null);

const hasText = computed(() => !written.value || isCardText(answer.value));
const hint = computed(() => {
  if (!hasText.value) return text.writeSomething;
  return chosen.value.length === 0 ? text.chooseOne(props.discardLabel.toLowerCase()) : '';
});

function keep() {
  if (hasText.value && chosen.value.length > 0) emit('keep', chosen.value, answer.value);
}
function toggle(circle: Circle) {
  const next = chosen.value.includes(circle) ? chosen.value.filter((c) => c !== circle) : [...chosen.value, circle];
  chosen.value = order.filter((c) => next.includes(c));
}

// Keys 1 to 4 switch a circle, Enter keeps and Backspace discards, unless the player is typing (IKI-12-R1,
// IKI-12-R2). In the text field Enter sends the form, which keeps the card.
function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  if (!(target instanceof Element) || target.matches('input, textarea')) return;
  if (event.key >= '1' && event.key <= '4' && event.key.length === 1) {
    event.preventDefault();
    toggle(order[Number(event.key) - 1]!);
  } else if (event.key === 'Enter' && !target.matches('button, a, label, [role="button"]')) {
    event.preventDefault();
    keep();
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    emit('discard');
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKey);
  root.value?.querySelector<HTMLElement>(written.value ? 'input' : 'h2')?.focus({ preventScroll: true });
});
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <form ref="root" @submit.prevent="keep">
    <GameCard :kicker="kicker" :kind="kind" :title="title" :label-for="written ? inputId : undefined">
      <template v-if="kickerCircle" #kicker><CircleBadge :circle="kickerCircle" /></template>
      <p v-if="context" class="muted context">{{ context }}</p>
      <input v-if="written" :id="inputId" v-model="answer" type="text" class="answer" :maxlength="cardTextMax" autocomplete="off" :placeholder="placeholder" />
      <CircleToggles v-model="chosen" :legend="legend" shortcuts />
      <div class="actions">
        <button type="submit" class="keep" :disabled="!hasText || chosen.length === 0">{{ text.keep }}</button>
        <button type="button" class="discard" @click="$emit('discard')">{{ discardLabel }}</button>
      </div>
      <p class="hint" role="status">{{ hint }}</p>
    </GameCard>
  </form>
</template>

<style scoped>
.context { margin-top: var(--space-2); }
.answer { display: block; width: 100%; font: inherit; color: var(--colour-ink); background: var(--colour-surface); margin-top: var(--space-4);
  border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-3); }
.answer:hover { border-color: var(--colour-ink); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.keep, .discard { font: inherit; font-weight: 600; cursor: pointer; border-radius: var(--radius-pill); padding: var(--space-2) var(--space-5); }
.keep { flex: 1; color: var(--colour-surface); background: var(--colour-ink); border: var(--border-thick) solid var(--colour-ink); }
.keep:disabled { color: var(--colour-muted); background: var(--colour-background); border-color: var(--colour-line); border-style: dashed; cursor: not-allowed; }
.discard { color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); }
.discard:hover { border-color: var(--colour-ink); }
.hint { font-size: var(--type-small); color: var(--colour-muted); margin-top: var(--space-3); min-height: var(--space-5); }
</style>
