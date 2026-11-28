<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { finalCutLimit, type FinalCut } from '@/application/queries/finalCut';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens } from '../../tokens/tokens';

// The final cut: more cards landed in all four circles than may stay, so the player chooses the ones that stay
// and, for each other card, the circle it fits least (IKI-54-R10 to IKI-54-R13). The screen only shows and asks:
// what is still missing is the game's rule, passed in.
const props = defineProps<{ cut: FinalCut }>();
const emit = defineEmits<{ confirm: [stays: number[], least: Record<number, Circle>]; back: [] }>();

const text = messages.solo.finalCut;
const circles = Object.keys(circleTokens) as Circle[];
const stays = ref<number[]>([]);
const least = reactive<Record<number, Circle>>({});
const heading = ref<HTMLElement | null>(null);

/** The circles chosen for the cards that do not stay. A card that stays has none. */
const chosenLeast = computed(() => Object.fromEntries(Object.entries(least).filter(([id]) => !stays.value.includes(Number(id)))) as Record<number, Circle>);
const missing = computed(() => props.cut.missing(stays.value, chosenLeast.value));
const hint = computed(() => {
  if (missing.value === 'ChooseThree') return text.chooseThree(finalCutLimit, stays.value.length);
  return missing.value === 'ChooseCircle' ? text.chooseCircle : '';
});

function toggle(id: number) {
  stays.value = stays.value.includes(id) ? stays.value.filter((other) => other !== id) : [...stays.value, id];
}
function confirm() {
  if (missing.value === null) emit('confirm', stays.value, chosenLeast.value);
}

onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<template>
  <section>
    <h1 ref="heading" tabindex="-1">{{ text.title }}</h1>
    <p class="muted">{{ text.intro(cut.cards.length, finalCutLimit) }}</p>

    <ul class="cards">
      <li v-for="card in cut.cards" :key="card.id" class="card" :class="{ staying: stays.includes(card.id) }">
        <h2>{{ card.text }}</h2>
        <button type="button" class="stay" :aria-pressed="stays.includes(card.id)" :aria-label="`${text.stays}: ${card.text}`" @click="toggle(card.id)">
          <span class="tick" aria-hidden="true">✓</span>{{ text.stays }}
        </button>
        <fieldset v-if="!stays.includes(card.id)" class="least">
          <legend>{{ text.least }}</legend>
          <label v-for="circle in circles" :key="circle" class="option">
            <input v-model="least[card.id]" type="radio" :name="`least-${card.id}`" :value="circle" />
            {{ messages.circles[circle] }}
          </label>
        </fieldset>
      </li>
    </ul>

    <p class="hint" role="status">{{ hint }}</p>
    <div class="actions">
      <AppButton kind="primary" :disabled="missing !== null" @click="confirm">{{ text.confirm }}</AppButton>
      <AppButton @click="$emit('back')">{{ text.back }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
h1:focus { outline: none; }
.cards { list-style: none; margin: var(--space-5) 0 0; padding: 0; display: grid; gap: var(--space-4); }
.card { background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-card); padding: var(--space-4); }
.card.staying { border-color: var(--colour-ink); }
h2 { font-size: var(--type-body); overflow-wrap: anywhere; }
.stay { display: inline-flex; align-items: center; gap: var(--space-2); font: inherit; font-weight: 600; cursor: pointer; margin-top: var(--space-3);
  color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-2) var(--space-4); }
.stay:hover { border-color: var(--colour-ink); }
.stay[aria-pressed='true'] { color: var(--colour-surface); background: var(--colour-ink); border-color: var(--colour-ink); }
.tick { visibility: hidden; font-weight: 800; }
.stay[aria-pressed='true'] .tick { visibility: visible; }
.least { border: 0; padding: 0; margin: var(--space-4) 0 0; min-width: 0; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); }
legend { padding: 0; font-weight: 600; margin-bottom: var(--space-2); }
.option { display: inline-flex; align-items: center; gap: var(--space-2); cursor: pointer; }
.hint { font-size: var(--type-small); color: var(--colour-muted); margin-top: var(--space-4); min-height: var(--space-5); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-3); }
</style>
