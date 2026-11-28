<script setup lang="ts">
import { cardTypeStep } from '@/application/queries/print';
import type { PrintCard } from '@/domain/print/printPlan';
import CircleBadge from '../../components/CircleBadge.vue';
import { messages } from '../../i18n/messages.en';

// One card of 63 by 88 mm (IKI-36-R1). A deck card shows its text, the word Ikigai and its number. A prompt card
// and a blank card show their circle by name, colour, symbol and pattern, so that they can be told apart in black
// and white (IKI-36-R6), and have lines to write on. A back shows a pattern only.
defineProps<{ card: PrintCard; back: boolean }>();

const text = messages.print.card;
</script>

<template>
  <div v-if="back" class="print-card card-back" />
  <div v-else-if="card.kind === 'deck'" class="print-card deck">
    <p class="brand">{{ text.brand }}</p>
    <p class="words" :class="cardTypeStep(card.text)">{{ card.text }}</p>
    <p class="number">{{ text.number(card.number) }}</p>
  </div>
  <div v-else class="print-card" :class="[card.kind, card.circle]">
    <div class="band"><CircleBadge :circle="card.circle" /><span class="pattern" :class="card.circle" /></div>
    <p v-if="card.kind === 'prompt'" class="words" :class="cardTypeStep(card.text)">{{ card.text }}</p>
    <p v-else class="about">{{ text.about }} <span class="rule inline" /></p>
    <div class="lines"><span v-for="line in card.kind === 'prompt' ? 3 : 4" :key="line" class="rule" /></div>
  </div>
</template>

<style scoped>
.print-card { box-sizing: border-box; width: var(--print-card-width); height: var(--print-card-height); padding: var(--print-card-inset); display: flex; flex-direction: column;
  gap: var(--print-card-inset); overflow: hidden; outline: var(--print-line) dashed var(--colour-muted); background: var(--colour-surface); }
.brand { font-size: var(--print-type-head); font-weight: 700; letter-spacing: var(--type-tracking); text-transform: uppercase; }
.number { font-size: var(--print-type-head); text-align: right; }
.words { flex: 1; display: flex; align-items: center; font-weight: 700; overflow-wrap: anywhere; line-height: 1.2; }
.words.large { font-size: var(--print-type-large); }
.words.medium { font-size: var(--print-type-medium); }
.words.small { font-size: var(--print-type-small); }
.prompt .words { flex: 0 1 auto; align-items: flex-start; }
.band { display: flex; align-items: center; gap: var(--print-card-inset); font-size: var(--print-type-head); }
.pattern { flex: 1; align-self: stretch; min-height: var(--print-band); border: var(--print-line) solid var(--colour-ink); }
/* A different pattern for each circle, drawn in ink only. */
.pattern.love { background: repeating-linear-gradient(45deg, var(--colour-ink) 0 var(--print-line), transparent var(--print-line) var(--print-stripe)); }
.pattern.good { background: repeating-linear-gradient(90deg, var(--colour-ink) 0 var(--print-line), transparent var(--print-line) var(--print-stripe)); }
.pattern.needs { background: radial-gradient(circle, var(--colour-ink) 0 var(--print-dot), transparent var(--print-dot)) 0 0 / var(--print-stripe) var(--print-stripe); }
.pattern.paid { background: repeating-linear-gradient(0deg, var(--colour-ink) 0 var(--print-line), transparent var(--print-line) var(--print-stripe)); }
.about { display: flex; align-items: flex-end; gap: var(--space-2); font-size: var(--print-type-small); font-weight: 700; }
.lines { flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; }
.rule { display: block; border-bottom: var(--print-line) solid var(--colour-ink); height: var(--print-rule-gap); }
.rule.inline { flex: 1; height: auto; }
/* A back has no frame and one pattern edge to edge, so that it still looks right a few millimetres off (IKI-36-R8). */
.card-back { outline: 0; padding: 0;
  background: repeating-linear-gradient(45deg, var(--colour-ink) 0 var(--print-line), transparent var(--print-line) var(--print-stripe)),
    repeating-linear-gradient(-45deg, var(--colour-ink) 0 var(--print-line), transparent var(--print-line) var(--print-stripe)); }
</style>
