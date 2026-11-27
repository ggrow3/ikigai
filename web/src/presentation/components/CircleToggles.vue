<script setup lang="ts">
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../i18n/messages.en';
import { circleTokens, cssName } from '../tokens/tokens';

// Four switches, one for each circle. A circle that is on shows a tick as well as its colour (IKI-4-R2), and
// each switch is a button that says whether it is pressed (IKI-12-R4).
const chosen = defineModel<Circle[]>({ required: true });
defineProps<{ legend: string }>();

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
      <button v-for="circle in all" :key="circle" type="button" class="toggle" :style="colours(circle)" :aria-pressed="chosen.includes(circle)" @click="toggle(circle)">
        <span class="dot" aria-hidden="true"></span>
        <span class="name">{{ messages.circles[circle] }}</span>
        <span class="tick" aria-hidden="true">✓</span>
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
.dot { flex: none; width: var(--size-dot); height: var(--size-dot); border-radius: var(--radius-pill); background: var(--on); border: var(--border-thin) solid var(--colour-outline); }
.name { flex: 1; }
.tick { visibility: hidden; font-weight: 800; }
.toggle[aria-pressed='true'] { background: var(--on); color: var(--on-text); border-color: var(--colour-outline); }
.toggle[aria-pressed='true'] .dot { background: var(--on-text); }
.toggle[aria-pressed='true'] .tick { visibility: visible; }
@media (max-width: 520px) { .grid { grid-template-columns: minmax(0, 1fr); } }
</style>
