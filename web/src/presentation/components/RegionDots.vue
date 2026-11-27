<script setup lang="ts">
import type { Circle } from '@/domain/shared/circle';
import { circleTokens, cssName } from '../tokens/tokens';

// One small dot for each circle of a region, in the circle colours (IKI-53-R4). It is only decoration: the
// region's name is always written beside it (IKI-53-R9).
defineProps<{ circles: readonly Circle[] }>();
const colour = (circle: Circle) => `var(${cssName(circleTokens[circle].colour)})`;
</script>

<template>
  <span class="dots" aria-hidden="true">
    <span v-for="circle in circles" :key="circle" class="dot" :style="{ background: colour(circle) }"></span>
  </span>
</template>

<style scoped>
.dots { display: inline-flex; flex: none; padding-right: var(--space-1); }
.dot { width: var(--size-dot); height: var(--size-dot); border-radius: var(--radius-pill); border: var(--border-thin) solid var(--colour-outline);
  margin-right: calc(var(--space-1) * -1); print-color-adjust: exact; -webkit-print-color-adjust: exact; }
</style>
