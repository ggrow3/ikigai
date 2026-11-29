<script setup lang="ts">
import { computed, ref } from 'vue';
import { diagramShape, drawableRegions, regionAt } from '@/application/queries/soloResults';
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../i18n/messages.en';
import { badgeCentre, diagramLayout } from '../tokens/diagramLayout';
import { circleTokens, cssName, textOnRegion } from '../tokens/tokens';

// The four-circle diagram with a count in every region (IKI-9). It is given the cards and the selected region,
// and says which region the player chose. It holds no game state of its own (IKI-9-R8), so the multiplayer
// reveal can use it too (IKI-23).
// Where it is shown, its four circles come together and then the counts of its regions arrive in turn: the
// regions of one circle, of two, of three, and the centre last (IKI-63-R5). That is five moves of `motion.slow`,
// one after another, and nothing waits for them (IKI-63-R6, IKI-63-R9).
const props = defineProps<{
  cards: readonly { region: { key: string } }[];
  /** The key of the selected region. */
  selected: string | null;
  /** Other words for the regions, as the anti-ikigai has: the lines drawn in a region and its spoken name (IKI-60-R11, IKI-60-R12). */
  labels?: { lines: Readonly<Record<string, readonly string[]>>; name: (key: string, name: string) => string; diagram: string };
}>();
const emit = defineEmits<{ select: [key: string] }>();

const text = messages.solo.results;
const shape = diagramShape;
const layout = diagramLayout;
const svg = ref<SVGSVGElement | null>(null);

const discs = (Object.keys(shape.centres) as Circle[]).map((circle) => ({
  circle,
  ...shape.centres[circle],
  fill: `var(${cssName(circleTokens[circle].colour)})`,
}));

const regions = computed(() =>
  drawableRegions().map((region) => {
    const drawn = layout.spots[region.key]!;
    const spot = { ...drawn, lines: props.labels?.lines[region.key] ?? drawn.lines };
    const count = props.cards.filter((card) => card.region.key === region.key).length;
    return {
      key: region.key,
      // The more circles a region is in, the later its count arrives.
      step: `step-${region.key.split('+').length}`,
      spot,
      badge: badgeCentre(drawn),
      count,
      name: text.badge(props.labels ? props.labels.name(region.key, region.name) : region.name, count),
      labelFill: `var(${cssName(textOnRegion(region.key.split('+') as Circle[]))})`,
    };
  }));

// A click or tap anywhere selects the region under it, worked out from the circles (IKI-9-R4). A badge can be
// wider than its region, so a click on a badge selects that badge's region instead.
function pick(event: MouseEvent) {
  const matrix = svg.value?.getScreenCTM();
  if (!matrix) return;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const key = regionAt(point.x, point.y);
  if (key) emit('select', key);
}
</script>

<template>
  <svg ref="svg" class="diagram" :viewBox="`0 0 ${shape.width} ${shape.height}`" role="group" :aria-label="labels?.diagram ?? text.diagram" @click="pick">
    <g class="discs" aria-hidden="true">
      <circle v-for="disc in discs" :key="disc.circle" :class="disc.circle" :cx="disc.x" :cy="disc.y" :r="shape.radius" :style="{ fill: disc.fill }" />
    </g>
    <g class="edges" aria-hidden="true">
      <circle v-for="disc in discs" :key="disc.circle" :class="disc.circle" :cx="disc.x" :cy="disc.y" :r="shape.radius" />
    </g>
    <g v-for="region in regions" :key="region.key" class="region" :class="[region.step, { zero: region.count === 0, selected: region.key === selected }]"
      role="button" tabindex="0" :aria-label="region.name" :aria-pressed="region.key === selected"
      @click.stop="emit('select', region.key)" @keydown.enter.prevent="emit('select', region.key)" @keydown.space.prevent="emit('select', region.key)">
      <text v-for="(line, index) in region.spot.lines" :key="line" class="label" :x="region.spot.x" :y="region.spot.y + index * layout.lineHeight"
        :font-size="region.spot.big && !labels ? layout.bigLabelSize : layout.labelSize" :style="{ fill: region.labelFill }">{{ line }}</text>
      <circle class="ring" :cx="region.badge.x" :cy="region.badge.y" :r="layout.badgeRadius + layout.ringGap" />
      <circle class="badge" :cx="region.badge.x" :cy="region.badge.y" :r="layout.badgeRadius" />
      <text class="count" :x="region.badge.x" :y="region.badge.y" :font-size="layout.countSize" dominant-baseline="central">{{ region.count }}</text>
    </g>
  </svg>
</template>

<style scoped>
.diagram { display: block; width: 100%; height: auto; cursor: pointer; touch-action: manipulation; }
.discs { isolation: isolate; }
.discs circle { mix-blend-mode: multiply; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.edges circle { fill: none; stroke: var(--colour-outline); stroke-width: var(--border-thin); }
text { font-family: inherit; font-weight: 700; text-anchor: middle; pointer-events: none; }
.region { outline: none; }
.ring { fill: none; stroke: none; }
.badge { fill: var(--colour-surface); stroke: var(--colour-outline); stroke-width: var(--border-thin); }
.count { fill: var(--colour-ink); }
/* An empty region is dimmed: a dashed edge and quieter figures, not colour alone (IKI-9-R3, IKI-12-R4). */
.zero .badge { stroke: var(--colour-muted); stroke-dasharray: var(--space-1); }
.zero .count { fill: var(--colour-muted); font-weight: 400; }
.selected .badge { fill: var(--colour-ink); stroke: var(--colour-surface); stroke-width: var(--border-thick); stroke-dasharray: none; }
.selected .count { fill: var(--colour-surface); font-weight: 700; }
.region:focus-visible .ring { fill: var(--colour-surface); stroke: var(--colour-ink); stroke-width: var(--border-thick); }
/* The circles come together: each starts a little way out, on its own side. */
.discs circle, .edges circle { transform-box: fill-box; animation: gather var(--motion-slow) ease-out backwards; }
.love { --from: translateY(-35%); }
.good { --from: translateX(-35%); }
.needs { --from: translateX(35%); }
.paid { --from: translateY(35%); }
@keyframes gather { from { opacity: 0; transform: var(--from); } to { opacity: 1; transform: none; } }
/* Then the counts arrive in turn, each step when the one before it has ended. */
.region { animation: appear var(--motion-slow) ease-out backwards; }
.step-1 { animation-delay: calc(var(--motion-slow) * 1); }
.step-2 { animation-delay: calc(var(--motion-slow) * 2); }
.step-3 { animation-delay: calc(var(--motion-slow) * 3); }
.step-4 { animation-delay: calc(var(--motion-slow) * 4); }
@keyframes appear { from { opacity: 0; } to { opacity: 1; } }
/* On paper the diagram is whole at once. */
@media print { .discs circle, .edges circle, .region { animation: none; } }
</style>
