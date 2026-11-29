<script setup lang="ts">
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../i18n/messages.en';
import { circleTokens, cssName } from '../tokens/tokens';

// Four switches, one for each circle. A circle that is on shows a tick as well as its colour (IKI-4-R2), and
// each switch is a button that says whether it is pressed (IKI-12-R4).
const chosen = defineModel<Circle[]>({ required: true });
// With shortcuts, each switch shows the key that works it: 1 to 4 (IKI-12-R1).
// A circle named in `full` has no place left: its switch cannot be turned on, and says so in words (IKI-58-R8).
// `names` gives the circles other names, as the anti circles have (IKI-60-R6).
defineProps<{ legend: string; shortcuts?: boolean; disabled?: boolean; full?: readonly Circle[]; names?: Readonly<Record<Circle, string>> }>();

const all = Object.keys(circleTokens) as Circle[];

function toggle(circle: Circle) {
  const next = chosen.value.includes(circle) ? chosen.value.filter((c) => c !== circle) : [...chosen.value, circle];
  chosen.value = all.filter((c) => next.includes(c));
}
const colours = (circle: Circle) => ({
  '--on': `var(${cssName(circleTokens[circle].colour)})`,
  '--on-text': `var(${cssName(circleTokens[circle].text)})`,
});
</script>

<template>
  <fieldset class="toggles">
    <legend>{{ legend }}</legend>
    <div class="grid">
      <button v-for="(circle, index) in all" :key="circle" type="button" class="toggle" :style="colours(circle)" :aria-pressed="chosen.includes(circle)" :disabled="disabled || (full?.includes(circle) && !chosen.includes(circle))" @click="toggle(circle)">
        <span class="dot" aria-hidden="true"></span>
        <span class="name">{{ names?.[circle] ?? messages.circles[circle] }}<span v-if="full?.includes(circle)" class="is-full"> · {{ messages.solo.patience.full }}</span></span>
        <span class="tick" aria-hidden="true">✓</span>
        <kbd v-if="shortcuts" aria-hidden="true">{{ index + 1 }}</kbd>
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
.toggles { border: 0; padding: 0; margin: var(--space-5) 0 0; min-width: 0; }
legend { padding: 0; font-weight: 600; margin-bottom: var(--space-2); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
.toggle { display: flex; align-items: center; gap: var(--space-2); font: inherit; font-weight: 600; line-height: 1.25; text-align: left; color: var(--colour-ink);
  background: var(--colour-surface); border: var(--border-thick) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-3);
  cursor: pointer; transition: background-color var(--motion-fast), border-color var(--motion-fast); }
.toggle:hover { border-color: var(--colour-ink); }
.toggle:disabled { cursor: not-allowed; border-style: dashed; }
.toggle:disabled:hover { border-color: var(--colour-line); }
.dot { flex: none; width: var(--size-dot); height: var(--size-dot); border-radius: var(--radius-pill); background: var(--on); border: var(--border-thin) solid var(--colour-outline); }
.name { flex: 1; }
.is-full { font-weight: 400; }
.tick { visibility: hidden; font-weight: 800; }
.toggle[aria-pressed='true'] { background: var(--on); color: var(--on-text); border-color: var(--colour-outline); }
.toggle[aria-pressed='true'] .dot { background: var(--on-text); }
.toggle[aria-pressed='true'] .tick { visibility: visible; }
kbd { font: inherit; font-size: var(--type-small); font-weight: 400; line-height: 1; color: var(--colour-muted); background: var(--colour-surface);
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-1) var(--space-2); }
/* A device with no hover has no keyboard to speak of, so the key hints are hidden (IKI-12-R8). */
@media (hover: none) { kbd { display: none; } }
@media (max-width: 520px) { .grid { grid-template-columns: minmax(0, 1fr); } }
</style>
