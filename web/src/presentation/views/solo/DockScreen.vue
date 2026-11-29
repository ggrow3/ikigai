<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { cardTextMax, isCardText } from '@/application/queries/cardText';
import type { DockView } from '@/application/queries/voyage';
import AppButton from '../../components/AppButton.vue';
import { messages } from '../../i18n/messages.en';

// The dock of a voyage (IKI-62-R4 to IKI-62-R8): the cards laid out, of which the player takes some aboard, and a
// field for cards of their own. The screen only shows and asks. Whether a card may come aboard is the game's rule.
const props = defineProps<{
  dock: DockView;
  /** A prompt shown as an idea for a card of the player's own (IKI-62-R6). */
  idea?: string | null;
}>();
const emit = defineEmits<{ take: [text: string]; ashore: [text: string]; write: [text: string]; idea: []; castOff: [] }>();

const text = messages.solo.voyage.dock;
const inputId = useId();
const words = ref('');
const heading = ref<HTMLElement | null>(null);

const status = computed(() => {
  const aboard = text.aboard(props.dock.aboard);
  if (props.dock.full) return `${aboard} ${text.full}`;
  return `${aboard} ${props.dock.canCastOff ? text.ready : text.more(props.dock.least - props.dock.aboard)}`;
});

function write() {
  if (isCardText(words.value)) emit('write', words.value);
}
/** A card that is ashore is asked aboard, and a card that is aboard is asked ashore. */
function press(card: { text: string; aboard: boolean }) {
  if (card.aboard) emit('ashore', card.text);
  else emit('take', card.text);
}
// The field is emptied once the card is aboard, and not before: a card the ship had no room for stays in it.
watch(() => props.dock.own.length, (now, before) => { if (now > before) words.value = ''; });

onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<template>
  <section class="stack">
    <h1 ref="heading" tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro(dock.cards.length, dock.least, dock.most) }}</p>

    <div class="cards" role="group" :aria-label="text.cards">
      <button v-for="card in dock.cards" :key="card.text" type="button" class="card" :aria-pressed="card.aboard" @click="press(card)">
        <span class="tick" aria-hidden="true">✓</span><span class="words">{{ card.text }}</span>
      </button>
    </div>

    <form class="panel own" @submit.prevent="write">
      <label class="label" :for="inputId">{{ idea ?? text.ownLabel }}</label>
      <div class="row">
        <input :id="inputId" v-model="words" type="text" class="field" :maxlength="cardTextMax" autocomplete="off" :placeholder="text.ownPlaceholder" />
        <button type="submit" class="add" :disabled="!isCardText(words)">{{ text.add }}</button>
      </div>
      <div class="more"><AppButton @click="emit('idea')">{{ text.idea }}</AppButton></div>
      <ul v-if="dock.own.length > 0" class="plain yours" :aria-label="text.yours">
        <li v-for="card in dock.own" :key="card">
          <span>{{ card }}</span>
          <button type="button" class="ashore" :aria-label="text.remove(card)" @click="emit('ashore', card)">{{ text.ashore }}</button>
        </li>
      </ul>
    </form>

    <div class="leave">
      <p class="count" role="status">{{ status }}</p>
      <AppButton kind="primary" :disabled="!dock.canCastOff" @click="emit('castOff')">{{ text.castOff }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
.cards { display: grid; gap: var(--space-2); grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-tile)), 1fr)); }
.card { display: flex; align-items: flex-start; gap: var(--space-2); min-height: calc(var(--size-swatch) * 1.5); font: inherit; font-weight: 600; line-height: 1.25; text-align: left;
  overflow-wrap: anywhere; color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line);
  border-radius: var(--radius-control); padding: var(--space-3); cursor: pointer; transition: background-color var(--motion-fast), border-color var(--motion-fast); }
.card:hover { border-color: var(--colour-ink); }
/* A card that is aboard is dark and shows a tick: not colour alone (IKI-12-R4). */
.tick { display: none; font-weight: 800; }
.card[aria-pressed='true'] { background: var(--colour-ink); border-color: var(--colour-ink); color: var(--colour-surface); }
.card[aria-pressed='true'] .tick { display: inline; }
.own { max-width: var(--size-card); }
.row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.row .field { flex: 1; width: auto; min-width: min(100%, var(--size-tile)); }
.add, .ashore { font: inherit; font-weight: 600; color: var(--colour-ink); background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line);
  border-radius: var(--radius-pill); padding: var(--space-2) var(--space-4); cursor: pointer; }
.add:hover, .ashore:hover { border-color: var(--colour-ink); }
.add:disabled { color: var(--colour-muted); background: var(--colour-background); border-style: dashed; cursor: not-allowed; }
.add:disabled:hover { border-color: var(--colour-line); }
.more { margin-top: var(--space-3); }
.yours { display: grid; gap: var(--space-2); margin-top: var(--space-4); }
.yours li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); overflow-wrap: anywhere; border-top: var(--border-thin) solid var(--colour-line);
  padding-top: var(--space-2); }
.ashore { font-size: var(--type-small); padding: var(--space-1) var(--space-3); white-space: nowrap; }
/* The count and Cast off stay in reach while the player goes through the cards. */
.leave { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3);
  background: var(--colour-background); border-top: var(--border-thin) solid var(--colour-line); padding: var(--space-3) 0; }
.count { font-weight: 600; }
.card, .field, .add, .ashore, .more :deep(.button) { scroll-margin-bottom: calc(var(--size-swatch) * 2.5); }
</style>
