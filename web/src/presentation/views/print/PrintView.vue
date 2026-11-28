<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watchEffect } from 'vue';
import { playerRange, printPlanFor, soloCardsToPrint, tableRange, tokensPerPage } from '@/application/queries/print';
import { usePrintStore } from '@/application/stores/printStore';
import { addCustomCard, addSoloCardsToPrint, changePrintOptions, openPrintPage, removeCustomCard } from '@/application/useCases/printTheGame';
import type { DeckSize, Ink, Paper, PrintOptions } from '@/domain/print/printPlan';
import AppButton from '../../components/AppButton.vue';
import { messages } from '../../i18n/messages.en';
import CardSheet from './CardSheet.vue';
import PlayMat from './PlayMat.vue';
import RulesSheet from './RulesSheet.vue';
import ScoreSheet from './ScoreSheet.vue';
import TokenSheet from './TokenSheet.vue';

// The "Print the game" page (IKI-39): the host chooses what to print, sees every page and the page count, and
// prints with the browser's own print dialog. Nothing is sent to a server (IKI-35-R4). What is on the screen in the
// preview is what is printed; the options and the buttons are left out of the print (IKI-39-R7).
// The options kept from last time are read before the page is first drawn (IKI-39-R8).
openPrintPage(globalThis.navigator?.language ?? '');
const store = usePrintStore();
const text = messages.print;
const ids = { paper: useId(), players: useId(), tables: useId(), deck: useId(), ink: useId(), custom: useId() };

const options = computed(() => store.options);
const plan = computed(() => printPlanFor(options.value));
const range = (r: { min: number; max: number }) => Array.from({ length: r.max - r.min + 1 }, (_, index) => r.min + index);
const included = Object.keys(text.options.includes) as (keyof PrintOptions['include'])[];
const count = (kind: 'deck' | 'prompts' | 'blanks') => plan.value.cardSheets.filter((sheet) => sheet.kind === kind && !sheet.back);
const cardsOf = (kind: 'deck' | 'prompts') => count(kind).flatMap((sheet) => sheet.cards).filter((card) => card.kind !== 'blank').length;

/** What will print, a line for each kind of sheet (IKI-39-R2). */
const lines = computed(() => {
  const made = plan.value;
  const s = text.summary;
  return [
    count('deck').length > 0 ? s.deck(count('deck').length, cardsOf('deck')) : '',
    count('prompts').length > 0 ? s.prompts(count('prompts').length, cardsOf('prompts')) : '',
    count('blanks').length > 0 ? s.blanks(count('blanks').length, made.blanks.printed, made.blanks.needed) : '',
    options.value.cardBacks && made.cardPages > 0 ? s.backs(made.cardPages / 2) : '',
    made.mats > 0 ? s.mats(made.mats, options.value.largeMat) : '',
    made.scoreSheets > 0 ? s.scoreSheets(made.scoreSheets) : '',
    made.tokenPages > 0 ? s.tokens(made.tokenPages, made.tokens) : '',
    made.rulesPages > 0 ? s.rules(made.rulesPages) : '',
  ].filter((line) => line !== '');
});
const tokenPages = computed(() => Array.from({ length: plan.value.tokenPages }, (_, index) => Math.min(tokensPerPage, plan.value.tokens - index * tokensPerPage)));
const mats = computed(() => range({ min: 1, max: plan.value.mats }));

const typed = ref('');
const refused = ref(false);
function add() {
  refused.value = !addCustomCard(typed.value);
  if (!refused.value) typed.value = '';
}
const fromSolo = computed(() => soloCardsToPrint().filter((card) => !options.value.customCards.some((kept) => kept.toLowerCase() === card.toLowerCase())).length);

const value = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value;
const ticked = (event: Event) => (event.target as HTMLInputElement).checked;
function print() {
  globalThis.print();
}

// The paper size chosen here is the paper size the print dialog opens with (IKI-39-R7).
let pageSize: HTMLStyleElement | null = null;
onMounted(() => {
  pageSize = document.createElement('style');
  document.head.appendChild(pageSize);
  watchEffect(() => {
    if (pageSize) pageSize.textContent = `@page { size: ${options.value.paper === 'Letter' ? 'letter' : 'A4'} portrait; margin: 0; }`;
  });
});
onBeforeUnmount(() => pageSize?.remove());
</script>

<template>
  <section class="print-root stack">
    <div class="stack no-print">
      <h1 tabindex="-1">{{ text.title }}</h1>
      <p class="narrow">{{ text.intro }}</p>
    </div>

    <div class="columns options no-print">
      <div class="panel stack">
        <h2>{{ text.options.title }}</h2>
        <div class="pair">
          <div>
            <label class="label" :for="ids.players">{{ text.options.players }}</label>
            <select :id="ids.players" class="field" :value="options.players" @change="changePrintOptions({ players: Number(value($event)) })">
              <option v-for="n in range(playerRange)" :key="n" :value="n">{{ n }}</option>
            </select>
          </div>
          <div>
            <label class="label" :for="ids.tables">{{ text.options.tables }}</label>
            <select :id="ids.tables" class="field" :value="options.tables" @change="changePrintOptions({ tables: Number(value($event)) })">
              <option v-for="n in range(tableRange)" :key="n" :value="n">{{ n }}</option>
            </select>
          </div>
        </div>
        <p v-if="plan.tableSizes.length > 1" class="muted small">{{ text.options.tablesOf(plan.tableSizes) }}</p>
        <div class="pair">
          <div>
            <label class="label" :for="ids.paper">{{ text.options.paper }}</label>
            <select :id="ids.paper" class="field" :value="options.paper" @change="changePrintOptions({ paper: value($event) as Paper })">
              <option v-for="(name, paper) in text.options.papers" :key="paper" :value="paper">{{ name }}</option>
            </select>
          </div>
          <div>
            <label class="label" :for="ids.ink">{{ text.options.ink }}</label>
            <select :id="ids.ink" class="field" :value="options.ink" @change="changePrintOptions({ ink: value($event) as Ink })">
              <option v-for="(name, ink) in text.options.inks" :key="ink" :value="ink">{{ name }}</option>
            </select>
          </div>
        </div>
        <div>
          <label class="label" :for="ids.deck">{{ text.options.deckSize }}</label>
          <select :id="ids.deck" class="field" :value="options.deckSize" @change="changePrintOptions({ deckSize: value($event) as DeckSize })">
            <option v-for="(name, size) in text.options.deckSizes" :key="size" :value="size">{{ name }}</option>
          </select>
        </div>
        <fieldset class="group">
          <legend class="label">{{ text.options.include }}</legend>
          <label v-for="key in included" :key="key" class="check">
            <input type="checkbox" :checked="options.include[key]" @change="changePrintOptions({ include: { ...options.include, [key]: ticked($event) } })" /> {{ text.options.includes[key] }}
          </label>
          <label class="check"><input type="checkbox" :checked="options.tokens" @change="changePrintOptions({ tokens: ticked($event) })" /> {{ text.options.tokens }}</label>
        </fieldset>
        <label class="check"><input type="checkbox" :checked="options.cardBacks" @change="changePrintOptions({ cardBacks: ticked($event) })" /> {{ text.options.cardBacks }}</label>
        <label class="check"><input type="checkbox" :checked="options.largeMat" @change="changePrintOptions({ largeMat: ticked($event) })" /> {{ text.options.largeMat }}</label>
      </div>

      <div class="stack">
        <div class="panel stack">
          <h2>{{ text.custom.title }}</h2>
          <form class="custom stack" @submit.prevent="add">
            <div>
              <label class="label" :for="ids.custom">{{ text.custom.label }}</label>
              <input :id="ids.custom" v-model="typed" class="field" type="text" autocomplete="off" />
            </div>
            <p v-if="refused" class="alert" role="alert">{{ text.custom.invalid }}</p>
            <div class="actions">
              <button type="submit" class="plain-button">{{ text.custom.add }}</button>
              <AppButton v-if="fromSolo > 0" @click="addSoloCardsToPrint()">{{ text.custom.fromSolo(fromSolo) }}</AppButton>
            </div>
          </form>
          <ul class="plain custom-cards">
            <li v-for="card in options.customCards" :key="card">
              <span>{{ card }}</span>
              <AppButton :aria-label="text.custom.remove(card)" @click="removeCustomCard(card)">✕</AppButton>
            </li>
          </ul>
        </div>

        <div class="panel stack">
          <h2>{{ text.summary.title }}</h2>
          <ul class="summary"><li v-for="line in lines" :key="line">{{ line }}</li></ul>
          <p class="total">{{ text.summary.total(plan.pages) }}</p>
        </div>
      </div>
    </div>

    <div class="print-bar actions no-print">
      <AppButton kind="primary" :disabled="plan.pages === 0" @click="print">{{ text.print }}</AppButton>
      <span class="muted">{{ text.scale }}</span>
      <p v-if="plan.warning" class="alert" role="alert">{{ text.summary.warning(plan.pages) }}</p>
    </div>

    <h2 class="no-print">{{ text.previewTitle }}</h2>
    <div class="preview" :class="[options.ink, options.paper.toLowerCase()]">
      <CardSheet v-for="(sheet, index) in plan.cardSheets" :key="`cards-${index}`" :sheet="sheet" />
      <template v-for="player in mats" :key="`mat-${player}`">
        <template v-if="options.largeMat"><PlayMat v-for="part in 4" :key="part" :part="part" /></template>
        <PlayMat v-else />
      </template>
      <ScoreSheet v-for="table in plan.scoreSheets" :key="`score-${table}`" :table="table" :tables="plan.scoreSheets" />
      <TokenSheet v-for="(tokens, index) in tokenPages" :key="`tokens-${index}`" :count="tokens" />
      <RulesSheet v-if="plan.rulesPages > 0" :players="plan.tableSizes[0] ?? options.players" />
    </div>
  </section>
</template>

<style scoped>
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.group { border: 0; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
.group legend { grid-column: 1 / -1; padding: 0; }
.check { display: flex; align-items: center; gap: var(--space-2); }
.custom-cards { display: grid; gap: var(--space-2); }
.custom-cards li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); border-bottom: var(--border-thin) solid var(--colour-line); padding-bottom: var(--space-2);
  overflow-wrap: anywhere; }
.plain-button { font: inherit; font-weight: 600; cursor: pointer; color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line);
  border-radius: var(--radius-pill); padding: var(--space-2) var(--space-5); }
.plain-button:hover { border-color: var(--colour-ink); }
.summary { margin: 0; padding-left: var(--space-5); display: grid; gap: var(--space-1); }
.total { font-weight: 700; }
</style>
