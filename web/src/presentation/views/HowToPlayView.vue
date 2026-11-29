<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { howToNumbers } from '@/application/queries/howToPlay';
import AppButton from '../components/AppButton.vue';
import { messages } from '../i18n/messages.en';

// Directions for each way of playing, as numbered steps (IKI-61). Every number comes from the rule set or from the
// solo game's own values (IKI-61-R6), and the steps for the table are those of the printed rules sheet (IKI-61-R7),
// with its table of blank cards under them (IKI-61-R10).
const text = messages.howTo;
const numbers = howToNumbers();
const solo = numbers.solo;
const match = numbers.match;
const sheet = messages.print.rules;

// A match of the Standard variant, part by part. Its steps are numbered through, from setting up to the scores.
const group = [
  { title: text.group.setUp, steps: text.group.setUpSteps(match), cards: false },
  { title: text.group.writing(match), steps: text.group.writingSteps(match), cards: true },
  { title: text.group.building(match), steps: text.group.buildingSteps(match), cards: false },
  { title: text.group.voting(match), steps: text.group.votingSteps, cards: false },
  { title: text.group.reveal, steps: text.group.revealSteps(match), cards: false },
].map((part, index, all) => ({ ...part, first: all.slice(0, index).reduce((sum, earlier) => sum + earlier.steps.length, 1) }));
const parts = [
  { id: 'solo', title: text.solo.title },
  { id: 'friends', title: text.friends.title },
  { id: 'table', title: text.table.title },
];
</script>

<template>
  <section class="stack how">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro }}</p>
    <nav class="parts" :aria-label="text.onThisPage">
      <RouterLink v-for="part in parts" :key="part.id" :to="`/how-to-play#${part.id}`">{{ part.title }}</RouterLink>
    </nav>

    <section id="solo" class="panel stack">
      <h2>{{ text.solo.title }}</h2>
      <p>{{ text.solo.idea }}</p>
      <p>{{ text.solo.voyage }}</p>
      <ol>
        <li v-for="step in text.solo.steps(solo)" :key="step">{{ step }}</li>
      </ol>
      <p><AppButton to="/solo">{{ messages.home.solo.action }}</AppButton></p>
    </section>

    <section id="friends" class="panel stack">
      <h2>{{ text.friends.title }}</h2>
      <p>{{ text.friends.idea }}</p>
      <p>{{ text.friends.need }}</p>

      <template v-if="match.duo">
        <h3 id="two">{{ text.two.title }}</h3>
        <ol class="two">
          <li v-for="step in text.two.steps(match)" :key="step">{{ step }}</li>
        </ol>
      </template>

      <template v-if="match.standard">
        <h3 id="group">{{ text.group.title(match.standard.from, match.standard.to) }}</h3>
        <template v-for="part in group" :key="part.title">
          <h4>{{ part.title }}</h4>
          <ol class="group" :start="part.first">
            <li v-for="step in part.steps" :key="step">{{ step }}</li>
          </ol>
          <table v-if="part.cards" class="cards">
            <caption>{{ text.group.tableCaption }}</caption>
            <thead>
              <tr><th v-for="head in text.group.tableHeads" :key="head" scope="col">{{ head }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in match.standard.rows" :key="row.players">
                <td>{{ row.players }}</td><td>{{ row.perOther }}</td><td>{{ row.inAll }}</td>
              </tr>
            </tbody>
          </table>
        </template>
      </template>

      <template v-if="match.large">
        <h3 id="large">{{ text.large.title(match.large.from, match.large.to) }}</h3>
        <p v-if="match.standard" class="large-intro">{{ text.large.intro(match.standard.from, match.standard.to) }}</p>
        <ul class="large">
          <li v-for="point in text.large.points(match.large)" :key="point">{{ point }}</li>
        </ul>
      </template>

      <h3 id="extras">{{ text.extras.title }}</h3>
      <ul class="extras">
        <li>{{ text.extras.introductions(match.questions) }}</li>
        <li>{{ text.extras.anti }}</li>
      </ul>

      <h3>{{ text.good.title }}</h3>
      <ul class="good">
        <li v-for="point in text.good.points" :key="point">{{ point }}</li>
        <li>{{ messages.play.privacy }}</li>
      </ul>
      <p><AppButton to="/play">{{ messages.home.play.action }}</AppButton></p>
    </section>

    <section id="table" class="panel stack">
      <h2>{{ text.table.title }}</h2>
      <p>{{ text.table.intro }}</p>
      <ol>
        <li v-for="step in sheet.steps" :key="step.name"><strong>{{ step.name }}.</strong> {{ step.text }}</li>
      </ol>
      <!-- The first step sends the reader to "the table below", as the printed sheet does (IKI-61-R10). -->
      <table v-if="match.standard" class="blanks">
        <caption>{{ sheet.blanksTitle }}</caption>
        <thead>
          <tr><th scope="col">{{ sheet.blanksPlayers }}</th><th scope="col">{{ sheet.blanksPerOther }}</th><th scope="col">{{ sheet.blanksEach }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in match.standard.rows" :key="row.players">
            <td>{{ row.players }}</td><td>{{ row.perOther }}</td><td>{{ row.inAll }}</td>
          </tr>
        </tbody>
      </table>
      <p><AppButton to="/print">{{ text.table.print }}</AppButton></p>
    </section>
  </section>
</template>

<style scoped>
.parts { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); font-weight: 600; }
.panel { scroll-margin-top: var(--space-4); }
/* A way of playing starts under a line, so that a reader looking for their number of players finds it. */
h3 { font-size: var(--type-card); margin-top: var(--space-5); padding-top: var(--space-4); border-top: var(--border-thin) solid var(--colour-line); scroll-margin-top: var(--space-4); }
h4 { font-size: var(--type-body); line-height: 1.2; margin: var(--space-4) 0 0; }
ol, ul { display: grid; gap: var(--space-2); margin-bottom: 0; padding-left: var(--space-5); max-width: var(--size-measure); }
h3 + ol, h3 + ul { margin-top: var(--space-3); }
h4 + ol { margin-top: var(--space-2); }
table { border-collapse: collapse; max-width: var(--size-measure); }
caption { text-align: left; font-weight: 600; padding-bottom: var(--space-1); }
th, td { text-align: left; padding: var(--space-1) var(--space-4) var(--space-1) 0; border-bottom: var(--border-thin) solid var(--colour-line); }
th { font-size: var(--type-small); }
</style>
