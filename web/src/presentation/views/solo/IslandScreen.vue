<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { IslandView } from '@/application/queries/voyage';
import AppButton from '../../components/AppButton.vue';
import CircleBadge from '../../components/CircleBadge.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// One island of a voyage (IKI-62-R11 to IKI-62-R16): its circle, its one question and one card at a time. The
// player drags the card into the circle, or uses the buttons or the keys (IKI-63-R10). Nothing of the other circles
// is shown (IKI-62-R14). The screen only shows and asks: each decision is taken by whoever uses it, at once, and
// what moves afterwards is only a picture of the card that has gone (IKI-63-R3, IKI-63-R9).
const props = defineProps<{ island: IslandView }>();
const emit = defineEmits<{ decide: [goesIn: boolean]; undo: []; sailOn: [] }>();

const text = messages.solo.voyage.island;
const root = ref<HTMLElement | null>(null);
const circle = ref<HTMLElement | null>(null);
const colours = computed(() => ({
  '--circle': `var(${cssName(circleTokens[props.island.circle].colour)})`,
  '--on-circle': `var(${cssName(circleTokens[props.island.circle].text)})`,
}));
const noticed = computed(() => {
  const remark = props.island.remark;
  if (!remark || remark.first === null) return '';
  if (remark.thread) return text.thread(remark.thread.count, remark.wentIn, messages.solo.voyage.threads[remark.thread.thread]);
  return remark.wentIn === 1 ? text.only(remark.first) : text.first(remark.first);
});

// Which way the card that has just gone moves: into the circle, away, or nowhere when a decision was taken back.
const went = ref<'in' | 'out' | 'back'>('back');
function decide(goesIn: boolean) {
  if (!props.island.card) return;
  went.value = goesIn ? 'in' : 'out';
  emit('decide', goesIn);
}
watch(() => props.island.position, (now, before) => { if (now < before) went.value = 'back'; });

// Dragging. The card follows the pointer, and a card let go over the circle goes in. Anywhere else it goes back
// to its place, and nothing is decided.
const drag = ref<{ pointer: number; fromX: number; fromY: number; x: number; y: number } | null>(null);
const over = ref(false);
const pulled = computed(() => (drag.value ? { transform: `translate(${drag.value.x}px, ${drag.value.y}px)`, transition: 'none' } : undefined));
function overCircle(x: number, y: number): boolean {
  const box = circle.value?.getBoundingClientRect();
  return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}
function grab(event: PointerEvent) {
  if (event.button !== 0) return;
  drag.value = { pointer: event.pointerId, fromX: event.clientX, fromY: event.clientY, x: 0, y: 0 };
  // The card keeps the pointer, so that it follows a fast hand. Where the browser will not give it, the card is
  // dragged all the same.
  try {
    (event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId);
  } catch {
    // Nothing to do.
  }
}
function pull(event: PointerEvent) {
  if (drag.value?.pointer !== event.pointerId) return;
  drag.value = { ...drag.value, x: event.clientX - drag.value.fromX, y: event.clientY - drag.value.fromY };
  over.value = overCircle(event.clientX, event.clientY);
}
function drop(event: PointerEvent) {
  if (drag.value?.pointer !== event.pointerId) return;
  const inCircle = overCircle(event.clientX, event.clientY);
  release();
  if (inCircle) decide(true);
}
function release() {
  drag.value = null;
  over.value = false;
}

// Enter puts the card in and Backspace leaves it out, unless the player is typing or is on a button, which Enter
// presses (IKI-12-R1).
function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || !props.island.card) return;
  const target = event.target;
  if (!(target instanceof Element) || target.matches('input, textarea')) return;
  if (event.key === 'Enter' && !target.matches('button, a, label, [role="button"]')) {
    event.preventDefault();
    decide(true);
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    decide(false);
  }
}

// A new island takes the focus to its heading, and a new card to the card's words, so that each is read out
// (IKI-12-R3).
async function focusOn(selector: string) {
  await nextTick();
  root.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}
// The card that is moving off is still on the page for a moment, so the words asked for are those of the card
// that is not leaving.
const words = '.now:not([class*="-leave-"]) h2';
watch(() => [props.island.island, props.island.position, props.island.card?.text] as const, ([island], [before]) => focusOn(island !== before ? 'h1' : words));
onMounted(() => {
  document.addEventListener('keydown', onKey);
  void focusOn('h1');
  // On a phone the island is scrolled to its heading, past the menu, so that the card is in view above the two
  // answers at the foot of the screen.
  if (globalThis.matchMedia?.('(max-width: 520px)').matches) root.value?.scrollIntoView?.({ block: 'start' });
});
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <section ref="root" class="island">
    <h1 tabindex="-1">{{ text.title(island.island, island.islands, messages.circles[island.circle]) }}</h1>

    <div ref="circle" class="circle" :class="{ over }" :style="colours">
      <!-- The heading above names the circle, so the circle itself shows its icon and its number. -->
      <CircleBadge :circle="island.circle" compact />
      <strong :key="island.inCircle" class="count">{{ text.inCircle(island.inCircle) }}</strong>
    </div>
    <p class="question">{{ text.questions[island.circle] }}</p>

    <template v-if="island.card">
      <div class="table">
        <Transition :name="went">
          <div :key="`${island.position}-${island.card.text}`" class="drag now" :class="{ held: drag }" :style="pulled"
            @pointerdown="grab" @pointermove="pull" @pointerup="drop" @pointercancel="release">
            <GameCard :kind="island.card.own ? 'own' : 'deck'" :kicker="island.card.own ? `${text.yours} · ${text.cardOf(island.position + 1, island.total)}` : text.cardOf(island.position + 1, island.total)"
              :title="island.card.text" />
          </div>
        </Transition>
      </div>
      <div class="actions decide">
        <AppButton kind="primary" @click="decide(true)">{{ text.in }}</AppButton>
        <AppButton @click="decide(false)">{{ text.out }}</AppButton>
      </div>
    </template>

    <div v-else-if="island.remark" class="now">
      <GameCard :kicker="text.done" :title="text.wentIn(island.remark.wentIn, island.remark.of)">
        <p v-if="noticed" class="noticed">{{ noticed }}</p>
        <div class="actions"><AppButton kind="primary" @click="emit('sailOn')">{{ island.last ? text.arrive : text.sailOn }}</AppButton></div>
      </GameCard>
    </div>

    <div class="under" role="group" :aria-label="text.more">
      <AppButton :disabled="!island.canUndo" @click="emit('undo')">{{ text.undo }}</AppButton>
    </div>
    <p v-if="island.card" class="hint muted">{{ text.drag }} <span class="keys">{{ text.keys }}</span></p>
  </section>
</template>

<style scoped>
.island { text-align: center; }
.circle { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-2); width: min(100%, calc(var(--size-tile) * 1.4));
  aspect-ratio: 1; margin: var(--space-4) auto 0; border-radius: var(--radius-pill); background: var(--circle); color: var(--on-circle);
  border: var(--border-thin) solid var(--colour-outline); transition: transform var(--motion-fast); }
/* The circle under a dragged card grows and gains a dashed ring: not colour alone (IKI-12-R4). */
.circle.over { transform: scale(1.06); outline: var(--border-thick) dashed var(--colour-ink); outline-offset: var(--space-1); }
.count { font-size: var(--type-title); line-height: 1; animation: pop var(--motion-fast) ease-out; }
.question { font-size: var(--type-card); font-weight: 600; margin-top: var(--space-4); }
/* The card that has gone and the card that has come share one place while the first moves off. */
.table { display: grid; }
.table > * { grid-area: 1 / 1; min-width: 0; }
.drag { touch-action: none; user-select: none; cursor: grab; transition: transform var(--motion-fast); }
.drag.held { cursor: grabbing; }
.drag :deep(.card), .now :deep(.card) { text-align: left; }
.in-leave-active { animation: into-circle var(--motion-slow) ease-in forwards; pointer-events: none; }
.out-leave-active { animation: away var(--motion-slow) ease-in forwards; pointer-events: none; }
.noticed { margin-top: var(--space-3); }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin-top: var(--space-5); }
.table + .actions { margin-top: 0; }
/* On a phone the circle is smaller, and the two answers stay at the foot of the screen, in reach of a thumb. */
@media (max-width: 520px) {
  .island { scroll-margin-top: var(--space-3); }
  h1 { font-size: var(--type-card); }
  .circle { width: min(100%, var(--size-tile)); margin-top: var(--space-3); }
  .question { margin-top: var(--space-3); }
  .decide { position: sticky; bottom: 0; background: var(--colour-background); border-top: var(--border-thin) solid var(--colour-line); padding: var(--space-3) 0; }
}
.under { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin-top: var(--space-5); }
.hint { font-size: var(--type-small); margin-top: var(--space-4); }
/* A device with no hover has no keyboard to speak of, so the key hints are hidden (IKI-12-R8). */
@media (hover: none) { .keys { display: none; } }
@keyframes into-circle { to { opacity: 0; transform: translateY(-120%) scale(0.2); } }
@keyframes away { to { opacity: 0; transform: translateX(40%) rotate(4deg); } }
@keyframes pop { from { transform: scale(1.4); } to { transform: none; } }
</style>
