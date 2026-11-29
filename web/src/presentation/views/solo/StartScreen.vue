<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { diagramShape } from '@/application/queries/soloResults';
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../../i18n/messages.en';
import { circleTokens, cssName } from '../../tokens/tokens';

// The first screen of the solo game (IKI-2). It only shows and asks: starting and continuing are done by whoever
// uses it, so that the gallery can show it with sample data.
// `onServer` says that games are also saved to the game server, which changes the notice (IKI-2-R1).
// `aboard` is given for a saved voyage that has not arrived: how many cards are aboard (IKI-62-R3).
const props = defineProps<{ savedCards: number | null; aboard?: number | null; onServer?: boolean; importError?: boolean }>();
const emit = defineEmits<{ sail: []; start: [mode: 'quick' | 'full']; continue: []; export: []; import: [file: File]; howTo: [] }>();

const text = messages.solo.start;
// The mark is the ikigai itself: the four circles of the diagram, in their places and their colours, overlapping.
const shape = diagramShape;
const discs = (Object.keys(shape.centres) as Circle[]).map((circle) => ({ circle, ...shape.centres[circle], fill: `var(${cssName(circleTokens[circle].colour)})` }));
const first = ref<HTMLButtonElement | null>(null);
const picker = ref<HTMLInputElement | null>(null);

// The chosen file is handed on, and the picker is emptied so that the same file can be chosen again.
function picked() {
  const file = picker.value?.files?.[0];
  if (file) emit('import', file);
  if (picker.value) picker.value.value = '';
}

// The main button has the focus when the screen opens: Continue if a game is saved, otherwise Set sail (IKI-62-R1).
onMounted(async () => {
  await nextTick();
  first.value?.focus({ preventScroll: true });
});
const saved = props.savedCards !== null;
</script>

<template>
  <section class="start stack">
    <svg class="mark" :viewBox="`0 0 ${shape.width} ${shape.height}`" aria-hidden="true" focusable="false">
      <circle v-for="disc in discs" :key="disc.circle" :cx="disc.x" :cy="disc.y" :r="shape.radius" :style="{ fill: disc.fill }" />
    </svg>
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="muted">{{ text.tagline }}</p>
    <p>{{ text.howTo }}</p>
    <p>{{ text.ownToo }}</p>
    <!-- A plain link to the directions for Solo Discovery, which whoever uses the screen follows without loading the page again (IKI-61-R8). -->
    <p class="small"><a href="/how-to-play#solo" @click.prevent="$emit('howTo')">{{ messages.howTo.link }}</a></p>
    <div v-if="saved" class="stack">
      <button ref="first" type="button" class="mode primary wide" @click="$emit('continue')">
        {{ aboard !== null && aboard !== undefined ? text.continueVoyage(aboard) : text.continue(savedCards ?? 0) }}
      </button>
      <p class="muted">{{ text.replaces }}</p>
    </div>
    <button :ref="(el) => { if (!saved) first = el as HTMLButtonElement; }" type="button" class="mode wide" :class="{ primary: !saved }" @click="$emit('sail')">
      {{ text.sail }} <small>{{ text.sailDetail }}</small>
    </button>
    <div class="classic stack">
      <h2>{{ text.classic }}</h2>
      <p class="muted small">{{ text.classicText }}</p>
      <div class="modes">
        <button type="button" class="mode" @click="$emit('start', 'quick')">{{ text.quick }} <small>{{ text.quickDetail }}</small></button>
        <button type="button" class="mode" @click="$emit('start', 'full')">{{ text.full }} <small>{{ text.fullDetail }}</small></button>
      </div>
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
.mark { display: block; width: calc(var(--size-swatch) * 3); height: auto; margin: 0 auto; isolation: isolate; }
.mark circle { mix-blend-mode: multiply; }
.modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.mode { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); font: inherit; font-weight: 600; color: var(--colour-ink); cursor: pointer;
  background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-card); padding: var(--space-4);
  transition: border-color var(--motion-fast); }
.mode:hover { border-color: var(--colour-ink); }
.mode small { font-weight: 400; font-size: var(--type-small); color: var(--colour-muted); }
.mode.primary { background: var(--colour-ink); border-color: var(--colour-ink); color: var(--colour-surface); }
.mode.primary small { color: var(--colour-line); }
.wide { width: 100%; }
.classic { border-top: var(--border-thin) solid var(--colour-line); padding-top: var(--space-4); }
.classic h2 { font-size: var(--type-body); }
.files { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-4); }
.file { font: inherit; font-size: var(--type-small); color: var(--colour-ink); background: none; border: 0; padding: var(--space-1); text-decoration: underline;
  cursor: pointer; }
.alert { text-align: left; }
@media (max-width: 520px) { .modes { grid-template-columns: minmax(0, 1fr); } }
</style>
