<script setup lang="ts">
import { cardsEachFor, cardsPerOtherPlayer, regionKey } from '@/application/queries/print';
import { messages } from '../../i18n/messages.en';

// The rules for playing at a table, on the two sides of one sheet (IKI-38). Everything a group needs is here, so
// that the game can be played without the website (IKI-35-R5). The words it shares with the online game come from
// the same messages module (IKI-38-R9), and the numbers from the same allocation (IKI-38-R4).
const props = defineProps<{ players: number }>();

const text = messages.print.rules;
const circles = messages.circles;
const standard = [3, 4, 5, 6, 7, 8].map((players) => ({ players, perOther: cardsPerOtherPlayer(players), each: cardsEachFor(players) }));
const regions = regionKey();
const short = messages.print.short;
</script>

<template>
  <section class="page rules">
    <h1>{{ text.title }}</h1>
    <p>{{ text.intro(circles.love, circles.good, circles.needs, circles.paid) }}</p>

    <h2>{{ text.needTitle }}</h2>
    <p>{{ text.need }}</p>

    <h2>{{ text.stepsTitle }}</h2>
    <ol class="steps">
      <li v-for="step in text.steps" :key="step.name"><strong>{{ step.name }}</strong>. {{ step.text }}</li>
    </ol>

    <h2>{{ text.blanksTitle }}</h2>
    <p v-if="cardsPerOtherPlayer(props.players) > 0 && props.players >= 3 && props.players <= 8">{{ text.blanksFor(props.players, cardsPerOtherPlayer(props.players)) }}</p>
    <table class="allocation">
      <thead><tr><th scope="col">{{ text.blanksPlayers }}</th><th scope="col">{{ text.blanksPerOther }}</th><th scope="col">{{ text.blanksEach }}</th></tr></thead>
      <tbody><tr v-for="row in standard" :key="row.players"><td>{{ row.players }}</td><td>{{ row.perOther }}</td><td>{{ row.each }}</td></tr></tbody>
    </table>
  </section>

  <section class="page rules">
    <h2>{{ text.scoringTitle }}</h2>
    <p>{{ text.scoring }}</p>
    <table class="example">
      <caption>{{ text.exampleTitle }}</caption>
      <thead><tr><th v-for="head in text.exampleHeads" :key="head" scope="col">{{ head }}</th></tr></thead>
      <tbody><tr v-for="row in text.exampleRows" :key="row[0]"><td v-for="cell in row" :key="cell">{{ cell }}</td></tr></tbody>
    </table>
    <p>{{ text.exampleTotal }}</p>

    <div class="sizes">
      <h2>{{ text.sizesTitle }}</h2>
      <p><strong>{{ text.sizeDuo }}</strong> {{ messages.room.lobby.variants.Duo }} {{ text.duoMore }}</p>
      <p><strong>{{ text.sizeLarge }}</strong> {{ text.tablesAdvice }} {{ messages.room.lobby.variants.LargeGroup }} {{ text.largeMore }}</p>
    </div>

    <div class="solo">
      <h2>{{ text.soloTitle }}</h2>
      <p>{{ text.solo }}</p>
    </div>

    <h2>{{ text.regionsTitle }}</h2>
    <ul class="plain regions">
      <li v-for="row in regions" :key="row.name"><strong>{{ row.name }}</strong> ({{ row.circles.map((c) => short[c]).join(' + ') }}). {{ row.note }}</li>
    </ul>

    <p class="tone"><strong>{{ text.toneTitle }}</strong> {{ text.tone }}</p>
    <p class="stock">{{ text.stock }}</p>
  </section>
</template>

<style scoped>
.rules { padding: var(--print-margin); font-size: var(--print-type-rules); line-height: 1.3; display: flex; flex-direction: column; gap: var(--space-1); }
h1 { font-size: var(--print-type-title); margin: 0; }
h2 { font-size: var(--print-type-small); margin: var(--space-1) 0 0; }
p, ol, ul { margin: 0; }
.steps { padding-left: var(--space-4); display: grid; gap: var(--space-1); }
table { border-collapse: collapse; }
th, td { border: var(--print-line) solid var(--colour-ink); padding: 0 var(--space-2); text-align: left; }
caption { text-align: left; font-weight: 700; }
.sizes, .solo { border: var(--print-line) solid var(--colour-ink); padding: var(--space-1) var(--space-2); display: grid; gap: var(--space-1); }
.sizes h2, .solo h2 { margin: 0; }
.regions { columns: 2; column-gap: var(--print-card-inset); }
.regions li { break-inside: avoid; }
.tone { border-left: var(--border-thick) solid var(--colour-ink); padding-left: var(--space-2); }
</style>
