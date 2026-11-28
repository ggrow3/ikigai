<script setup lang="ts">
import type { CardSheet } from '@/domain/print/printPlan';
import { messages } from '../../i18n/messages.en';
import PrintCard from './PrintCard.vue';

// One page of nine cards, three by three (IKI-36-R1), with cut lines between the cards and crop marks at the page
// edge (IKI-36-R2). The header is outside the cards and names the kind of sheet and its number (IKI-36-R7). A back
// sheet is laid out mirrored, so that each back falls behind its front when the paper is turned on its long edge
// (IKI-36-R8). A card is never split: the page breaks only between sheets (IKI-36-R10).
defineProps<{ sheet: CardSheet }>();

const text = messages.print.sheet;
const marks = [0, 1, 2, 3];
</script>

<template>
  <section class="page cards" :class="{ back: sheet.back }">
    <p class="page-head">{{ sheet.back ? text.backs(text.kinds[sheet.kind], sheet.number) : text.fronts(text.kinds[sheet.kind], sheet.number) }}<template v-if="sheet.first"> · {{ text.actualSize }}</template></p>
    <template v-for="k in marks" :key="k">
      <i class="crop top" :style="{ '--k': k }" /><i class="crop bottom" :style="{ '--k': k }" /><i class="crop left" :style="{ '--k': k }" /><i class="crop right" :style="{ '--k': k }" />
    </template>
    <div class="grid">
      <PrintCard v-for="(card, index) in sheet.cards" :key="index" :card="card" :back="sheet.back" />
    </div>
  </section>
</template>

<style scoped>
.cards { --grid-left: calc((var(--print-page-width) - 3 * var(--print-card-width)) / 2); --grid-top: calc((var(--print-page-height) - 3 * var(--print-card-height)) / 2); }
.grid { position: absolute; left: var(--grid-left); top: var(--grid-top); display: grid; grid-template-columns: repeat(3, var(--print-card-width)); grid-auto-rows: var(--print-card-height); }
.back .grid { direction: rtl; }
.page-head { position: absolute; left: var(--grid-left); top: calc(var(--grid-top) - var(--print-crop-mark) - var(--print-crop-gap)); font-size: var(--print-type-head); line-height: 1;
  padding-left: var(--print-card-inset); }
.crop { position: absolute; background: var(--colour-ink); }
.crop.top, .crop.bottom { width: var(--print-line); height: var(--print-crop-mark); left: calc(var(--grid-left) + var(--k) * var(--print-card-width)); }
.crop.top { top: calc(var(--grid-top) - var(--print-crop-mark) - var(--print-crop-gap)); }
.crop.bottom { top: calc(var(--grid-top) + 3 * var(--print-card-height) + var(--print-crop-gap)); }
.crop.left, .crop.right { height: var(--print-line); width: var(--print-crop-mark); top: calc(var(--grid-top) + var(--k) * var(--print-card-height)); }
.crop.left { left: calc(var(--grid-left) - var(--print-crop-mark) - var(--print-crop-gap)); }
.crop.right { left: calc(var(--grid-left) + 3 * var(--print-card-width) + var(--print-crop-gap)); }
</style>
