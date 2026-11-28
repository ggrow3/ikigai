<script setup lang="ts">
import { messages } from '../../i18n/messages.en';

// The score sheet of one table (IKI-37-R5, IKI-37-R6): rows for up to 8 players, the point values in the column
// headings, and for each player a strip to write the cards of their named overlaps. The words of the columns are
// the ones the online scores use (IKI-38-R9).
defineProps<{ table: number; tables: number }>();

const text = messages.print.score;
const columns = messages.room.scores;
const rows = 8;
</script>

<template>
  <section class="page score">
    <h1>{{ tables > 1 ? text.titleOf(table, tables) : text.title }}</h1>
    <table>
      <thead>
        <tr>
          <th scope="col" class="who">{{ columns.player }}</th>
          <th scope="col">{{ columns.fromChoices }} <span class="points">{{ text.perCircle }}</span></th>
          <th scope="col">{{ columns.fromFunniest }} <span class="points">{{ text.perVote }}</span></th>
          <th scope="col">{{ columns.fromAccurate }} <span class="points">{{ text.perVote }}</span></th>
          <th scope="col">{{ columns.total }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row"><td v-for="cell in 5" :key="cell" /></tr>
      </tbody>
    </table>
    <h2>{{ text.strips }}</h2>
    <div v-for="row in rows" :key="row" class="strip">
      <span class="who">{{ row }}.</span>
      <span v-for="name in text.overlaps" :key="name" class="space">{{ name }}</span>
    </div>
  </section>
</template>

<style scoped>
.score { padding: var(--print-margin); display: flex; flex-direction: column; gap: var(--print-card-inset); }
h1 { font-size: var(--print-type-title); margin: 0; }
h2 { font-size: var(--print-type-medium); margin: 0; }
table { width: 100%; border-collapse: collapse; }
th, td { border: var(--print-line) solid var(--colour-ink); padding: var(--space-1) var(--space-2); text-align: left; height: var(--print-rule-gap); }
th { font-size: var(--print-type-rules); vertical-align: bottom; }
.who { width: 30%; }
.points { display: block; font-weight: 400; }
.strip { flex: 1; display: grid; grid-template-columns: var(--print-rule-gap) repeat(5, 1fr); border: var(--print-line) solid var(--colour-ink); }
.strip .who { width: auto; padding: var(--space-1); font-weight: 700; }
.space { border-left: var(--print-line) solid var(--colour-ink); padding: var(--space-1); font-size: var(--print-type-head); }
</style>
