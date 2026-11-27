<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// The first screen of the solo game (IKI-2). It only shows and asks: starting and continuing are done by whoever
// uses it, so that the gallery can show it with sample data.
const props = defineProps<{ savedCards: number | null }>();
defineEmits<{ start: [mode: 'quick' | 'full']; continue: [] }>();

const text = messages.solo.start;
const dots = Object.values(circleTokens).map((pair) => `var(${cssName(pair.colour)})`);
const first = ref<HTMLButtonElement | null>(null);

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
    </div>
    <p class="muted small">{{ text.saved }}</p>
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
@media (max-width: 520px) { .modes { grid-template-columns: minmax(0, 1fr); } }
</style>
