<script setup lang="ts">
import { regionKey } from '@/application/queries/print';
import CircleBadge from '../../components/CircleBadge.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import { messages } from '../../i18n/messages.en';

// A player's mat (IKI-37): the four-circle diagram of the results screen, a name line, and four numbered spaces
// outside it where a card is laid, each with a tick box for every circle. The cards are bigger than the regions,
// so a card's region is read from its ticks with the key, which names every region (IKI-37-R1, IKI-37-R2).
// With `part` it is one quarter of the large mat, printed on four pages to tape together (IKI-37-R3).
defineProps<{ part?: number }>();

const text = messages.print.mat;
const key = regionKey();
const short = messages.print.short;
const circles = Object.keys(short) as (keyof typeof short)[];
</script>

<template>
  <section v-if="part" class="page mat large" :class="`part-${part}`">
    <p class="part-note">{{ text.largePart(part) }}</p>
    <div class="poster"><IkigaiDiagram :cards="[]" :selected="null" /></div>
    <i class="join across" /><i class="join down" />
  </section>
  <section v-else class="page mat">
    <div class="top">
      <h1>{{ text.title }}</h1>
      <p class="name">{{ text.name }} <span class="rule" /></p>
    </div>
    <div class="middle">
      <div class="diagram"><IkigaiDiagram :cards="[]" :selected="null" /></div>
      <ul class="plain key">
        <li v-for="row in key" :key="row.name"><span class="ticks">{{ row.circles.map((c) => short[c]).join(' + ') }}</span> <strong>{{ row.name }}</strong></li>
      </ul>
    </div>
    <p class="how">{{ text.how }}</p>
    <div class="corners">
      <div v-for="n in 4" :key="n" class="corner">
        <!-- The size of a card laid on its side, so that a full-size card fits the space (IKI-37-R2). -->
        <div class="space"><p class="where">{{ text.corner(n) }}</p></div>
        <ul class="plain boxes">
          <li v-for="circle in circles" :key="circle"><span class="tick" /><CircleBadge :circle="circle" compact /><span>{{ short[circle] }}</span></li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mat { padding: var(--print-margin); display: flex; flex-direction: column; gap: var(--print-card-inset); }
.top { display: flex; align-items: flex-end; gap: var(--print-margin); }
h1 { font-size: var(--print-type-title); margin: 0; }
.name { flex: 1; display: flex; align-items: flex-end; gap: var(--space-2); font-weight: 700; }
.rule { flex: 1; border-bottom: var(--print-line) solid var(--colour-ink); }
.middle { display: flex; gap: var(--print-card-inset); align-items: flex-start; }
.diagram { flex: 0 0 var(--print-mat-diagram); }
.key { flex: 1; display: grid; grid-template-columns: repeat(2, 1fr); column-gap: var(--print-card-inset); align-content: start; font-size: var(--print-type-head); }
.key li { display: flex; justify-content: space-between; gap: var(--space-2); border-bottom: var(--print-line) dotted var(--colour-muted); }
.how { font-size: var(--print-type-rules); }
.corners { flex: 1; display: grid; grid-template-columns: repeat(2, var(--print-card-height)); justify-content: space-between; align-content: space-evenly; gap: var(--space-2); }
.corner { display: grid; gap: var(--space-1); }
.space { box-sizing: border-box; width: var(--print-card-height); height: var(--print-card-width); border: var(--print-line) dashed var(--colour-ink); padding: var(--print-card-inset); }
.where { font-weight: 700; color: var(--colour-muted); }
.boxes { display: flex; justify-content: space-between; font-size: var(--print-type-head); }
.boxes li { display: flex; align-items: center; gap: var(--space-1); }
.tick { flex: 0 0 var(--print-tick); height: var(--print-tick); border: var(--print-line) solid var(--colour-ink); }
/* The large mat: the same diagram at twice the page, with this page showing one quarter of it. */
.large { padding: 0; }
.poster { position: absolute; width: calc(2 * var(--print-page-width) - 4 * var(--print-margin)); left: var(--print-margin); top: calc(2 * var(--print-margin)); }
.part-2 .poster, .part-4 .poster { left: calc(3 * var(--print-margin) - var(--print-page-width)); }
.part-3 .poster, .part-4 .poster { top: calc(4 * var(--print-margin) - var(--print-page-height)); }
.part-note { position: absolute; left: var(--print-margin); top: var(--print-card-inset); font-size: var(--print-type-head); }
.join { position: absolute; background: var(--colour-ink); }
.join.across { height: var(--print-line); width: var(--print-crop-mark); top: 50%; }
.join.down { width: var(--print-line); height: var(--print-crop-mark); left: 50%; }
.part-1 .join.across, .part-3 .join.across { right: 0; }
.part-2 .join.across, .part-4 .join.across { left: 0; }
.part-1 .join.down, .part-2 .join.down { bottom: 0; }
.part-3 .join.down, .part-4 .join.down { top: 0; }
</style>
