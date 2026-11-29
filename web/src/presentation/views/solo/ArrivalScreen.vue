<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { ArrivalView, LogbookRemark } from '@/application/queries/voyage';
import AppButton from '../../components/AppButton.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import { messages } from '../../i18n/messages.en';

// The arrival of a voyage (IKI-62-R22): the four circles come together with the number of cards in each region,
// and the logbook says what the game noticed and what was left on the dock. Each remark is a fact about the
// player's own decisions, put into words here (IKI-62-R24). The screen only shows and asks.
const props = defineProps<{ arrival: ArrivalView }>();
const emit = defineEmits<{ explore: [] }>();

const text = messages.solo.voyage.arrival;
const voyage = messages.solo.voyage;
const circles = messages.circles;
const heading = ref<HTMLElement | null>(null);

function say(remark: LogbookRemark): string {
  switch (remark.kind) {
    case 'centre': return text.centre(remark.cards);
    case 'nearest': return text.nearest(remark.card, circles[remark.missed]);
    case 'neverTogether': return text.neverTogether(voyage.phrase[remark.first], voyage.phrase[remark.second]);
    case 'alwaysTogether': return text.alwaysTogether(voyage.phrase[remark.first], voyage.phrase[remark.second]);
    case 'thread': return text.thread(remark.count, remark.of, voyage.threads[remark.thread]);
    case 'nowhere': return text.nowhere(remark.cards);
    case 'fullest': return text.fullest(circles[remark.fullest], remark.most, circles[remark.emptiest], remark.least);
  }
}
const remarks = computed(() => props.arrival.logbook.remarks.map(say));
const leftThread = computed(() => {
  const found = props.arrival.logbook.leftThread;
  return found ? text.leftThread(voyage.threads[found.thread]) : '';
});

onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<template>
  <section class="stack">
    <h1 ref="heading" tabindex="-1">{{ text.title }}</h1>
    <p class="lead">{{ text.lead(arrival.kept) }}</p>

    <div class="grid">
      <IkigaiDiagram :cards="arrival.cards" :selected="null" @select="emit('explore')" />
      <div class="stack">
        <div class="panel logbook">
          <h2>{{ text.logbook }}</h2>
          <ul v-if="remarks.length > 0">
            <li v-for="remark in remarks" :key="remark">{{ remark }}</li>
          </ul>
          <p v-else class="muted nothing">{{ text.nothing }}</p>
        </div>
        <div class="panel left">
          <h2>{{ text.left }}</h2>
          <p v-if="leftThread" class="thread">{{ leftThread }}</p>
          <ul>
            <li v-for="card in arrival.logbook.left" :key="card">{{ card }}</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="actions">
      <AppButton kind="primary" @click="emit('explore')">{{ text.explore }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
.lead { max-width: var(--size-card); }
.grid { display: grid; gap: var(--space-5); align-items: start; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); }
.panel ul { display: grid; gap: var(--space-2); margin: var(--space-3) 0 0; padding-left: var(--space-5); }
.logbook li { font-weight: 600; }
.nothing, .thread { margin-top: var(--space-3); }
.thread { font-weight: 600; }
.left li { color: var(--colour-muted); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
</style>
