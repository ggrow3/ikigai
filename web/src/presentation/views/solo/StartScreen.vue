<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// The first screen of the solo game (IKI-2). It only shows and asks: starting and continuing are done by whoever
// uses it, so that the gallery can show it with sample data.
// `onServer` says that games are also saved to the game server, which changes the notice (IKI-2-R1).
// `patienceBest` is the fewest turns a game of Patience was won in, when one is kept (IKI-58-R18).
// `sweepBest` is the fewest doubts turned in a game of Sweep that was won, when one is kept (IKI-59-R16).
const props = defineProps<{ savedCards: number | null; onServer?: boolean; importError?: boolean; patienceBest?: number | null; sweepBest?: number | null }>();
const emit = defineEmits<{ start: [mode: 'quick' | 'full' | 'patience' | 'sweep']; continue: []; export: []; import: [file: File] }>();

const text = messages.solo.start;
const dots = Object.values(circleTokens).map((pair) => `var(${cssName(pair.colour)})`);
const first = ref<HTMLButtonElement | null>(null);
const picker = ref<HTMLInputElement | null>(null);

// The chosen file is handed on, and the picker is emptied so that the same file can be chosen again.
function picked() {
  const file = picker.value?.files?.[0];
  if (file) emit('import', file);
  if (picker.value) picker.value.value = '';
}

// The main button has the focus when the screen opens: Continue if a game is saved, otherwise Quick game.
onMounted(async () => {
  await nextTick();
  first.value?.focus({ preventScroll: true });
});
const saved = props.savedCards !== null;
</script>

<template>
  <section class="start stack">
    <div class="dots" aria-hidden="true"><span v-for="colour in dots" :key="colour" :style="{ background: colour }"></span></div>
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="muted">{{ text.tagline }}</p>
    <p>{{ text.howTo }}</p>
    <div v-if="saved" class="stack">
      <button ref="first" type="button" class="mode primary wide" @click="$emit('continue')">{{ text.continue(savedCards ?? 0) }}</button>
      <p class="muted">{{ text.replaces }}</p>
    </div>
    <div class="modes">
      <button :ref="(el) => { if (!saved) first = el as HTMLButtonElement; }" type="button" class="mode" :class="{ primary: !saved }" @click="$emit('start', 'quick')">
        {{ text.quick }} <small>{{ text.quickDetail }}</small>
      </button>
      <button type="button" class="mode" @click="$emit('start', 'full')">{{ text.full }} <small>{{ text.fullDetail }}</small></button>
      <button type="button" class="mode" @click="$emit('start', 'patience')">
        {{ text.patience }} <small>{{ text.patienceDetail }}</small>
        <small v-if="patienceBest">{{ text.patienceBest(patienceBest) }}</small>
      </button>
      <button type="button" class="mode" @click="$emit('start', 'sweep')">
        {{ text.sweep }} <small>{{ text.sweepDetail }}</small>
        <small v-if="sweepBest !== null && sweepBest !== undefined">{{ text.sweepBest(sweepBest) }}</small>
      </button>
    </div>
    <div class="files">
      <button v-if="saved" type="button" class="file" @click="$emit('export')">{{ text.export }}</button>
      <button type="button" class="file" @click="picker?.click()">{{ text.import }}</button>
      <input ref="picker" type="file" accept="application/json,.json" hidden :aria-label="text.import" @change="picked" />
    </div>
    <p v-if="importError" class="alert" role="alert">{{ text.notASavedGame }}</p>
    <p class="muted small">{{ onServer ? text.savedOnServer : text.saved }}</p>
  </section>
</template>

<style scoped>
.start { max-width: var(--size-measure); margin: 0 auto; text-align: center; padding-top: var(--space-5); }
.dots { display: flex; justify-content: center; }
.dots span { width: var(--size-swatch); height: var(--size-swatch); border-radius: var(--radius-pill); margin: 0 calc(var(--space-2) * -1); mix-blend-mode: multiply; }
.modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.mode { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); font: inherit; font-weight: 600; color: var(--colour-ink); cursor: pointer;
  background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-card); padding: var(--space-4);
  transition: border-color var(--motion-fast); }
.mode:hover { border-color: var(--colour-ink); }
.mode small { font-weight: 400; font-size: var(--type-small); color: var(--colour-muted); }
.mode.primary { background: var(--colour-ink); border-color: var(--colour-ink); color: var(--colour-surface); }
.mode.primary small { color: var(--colour-line); }
.wide { width: 100%; }
.files { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-4); }
.file { font: inherit; font-size: var(--type-small); color: var(--colour-ink); background: none; border: 0; padding: var(--space-1); text-decoration: underline;
  cursor: pointer; }
.alert { text-align: left; }
@media (max-width: 520px) { .modes { grid-template-columns: minmax(0, 1fr); } }
</style>
