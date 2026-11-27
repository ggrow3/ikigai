<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import type { SoloResults } from '@/domain/reflection/soloResults';
import AppButton from '../../components/AppButton.vue';
import CardList from '../../components/CardList.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import RegionDots from '../../components/RegionDots.vue';
import { messages } from '../../i18n/messages.en';

// The results of a solo game: the diagram, the cards of the chosen region, and every card in words
// (IKI-9, IKI-10). It only shows and asks: going back and erasing are done by whoever uses it, so that the
// gallery can show it with sample data.
const props = defineProps<{ results: SoloResults }>();
defineEmits<{ back: []; playAgain: [] }>();

const text = messages.solo.results;
const ikigaiKey = 'love+good+needs+paid';

// The Ikigai region is selected when the screen opens (IKI-9-R7).
const selectedKey = ref(ikigaiKey);
const selected = computed(() => props.results.groups.get(selectedKey.value)!);

const diagramCards = computed(() => [...props.results.groups.values()].flatMap((group) => group.cards.map(() => ({ region: group.region }))));

const lead = computed(() => {
  const l = props.results.lead;
  if (l.kind === 'ikigai') return text.lead.ikigai(l.count);
  if (l.kind === 'fullestOverlap') return text.lead.fullestOverlap(l.region.name, l.count);
  return text.lead[l.kind];
});

// Nothing is erased until the player says yes (IKI-10-R7).
const confirming = ref(false);
const no = ref<HTMLButtonElement | null>(null);
const playAgain = ref<HTMLButtonElement | null>(null);
async function ask(now: boolean) {
  confirming.value = now;
  await nextTick();
  (now ? no.value : playAgain.value)?.focus();
}
function print() {
  globalThis.print();
}
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="lead">{{ lead }}</p>

    <div class="grid">
      <IkigaiDiagram :cards="diagramCards" :selected="selectedKey" @select="selectedKey = $event" />
      <div class="panel chosen" aria-live="polite">
        <p class="kicker"><RegionDots :circles="selected.circles" />{{ text.cards(selected.cards.length) }}</p>
        <h2>{{ selected.region.name }}</h2>
        <p class="muted">{{ selected.region.note }}</p>
        <CardList v-if="selected.cards.length > 0" :cards="selected.cards" />
        <p v-else class="none">{{ text.noCards }}</p>
      </div>
    </div>

    <div class="summary" :aria-label="text.summary" role="region">
      <section v-for="section in results.sections" :key="section.id">
        <h2>{{ text.sections[section.id].title }}</h2>
        <template v-if="section.id === 'ikigai'">
          <p class="muted">{{ section.groups[0]!.cards.length > 0 ? section.groups[0]!.region.note : text.noIkigai }}</p>
          <CardList v-if="section.groups[0]!.cards.length > 0" :cards="section.groups[0]!.cards" />
        </template>
        <template v-else>
          <p v-if="text.sections[section.id].intro" class="muted">{{ text.sections[section.id].intro }}</p>
          <div class="groups">
            <div v-for="group in section.groups" :key="group.region.key" class="group">
              <h3><RegionDots :circles="group.circles" />{{ group.region.name }}</h3>
              <p class="muted small">{{ group.region.note }}</p>
              <CardList :cards="group.cards" />
            </div>
          </div>
        </template>
      </section>
    </div>

    <div class="actions no-print">
      <AppButton kind="primary" @click="$emit('back')">{{ text.back }}</AppButton>
      <AppButton @click="print">{{ text.print }}</AppButton>
      <span v-if="confirming" class="confirm" role="group" :aria-label="text.erase">
        <span>{{ text.erase }}</span>
        <button type="button" class="plain" @click="$emit('playAgain')">{{ text.yes }}</button>
        <button ref="no" type="button" class="plain" @click="ask(false)">{{ text.no }}</button>
      </span>
      <button v-else ref="playAgain" type="button" class="plain" @click="ask(true)">{{ text.playAgain }}</button>
    </div>
  </section>
</template>

<style scoped>
.lead { max-width: var(--size-card); }
.grid { display: grid; gap: var(--space-5); align-items: start; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); }
.kicker { display: flex; align-items: center; gap: var(--space-2); font-size: var(--type-small); font-weight: 700; letter-spacing: var(--type-tracking); text-transform: uppercase; color: var(--colour-muted); }
.chosen h2 { margin-top: var(--space-2); }
.none { margin-top: var(--space-3); }
.summary section { border-top: var(--border-thin) solid var(--colour-line); padding-top: var(--space-4); margin-top: var(--space-5); }
.groups { display: grid; gap: var(--space-2) var(--space-5); grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); }
.group { break-inside: avoid; }
h3 { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-4); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-top: var(--space-6); }
.confirm { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
.plain { font: inherit; font-weight: 600; color: var(--colour-ink); background: none; border: var(--border-thick) solid transparent; border-radius: var(--radius-pill);
  padding: var(--space-2) var(--space-3); cursor: pointer; text-decoration: underline; }
.plain:hover { border-color: var(--colour-line); }
@media print {
  .chosen { display: none; }
  .grid { display: block; max-width: var(--size-measure); margin-left: auto; margin-right: auto; }
}
</style>
