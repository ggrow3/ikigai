<script setup lang="ts">
import { computed } from 'vue';
import type { Circle } from '@/domain/shared/circle';
import { messages } from '../i18n/messages.en';
import { circleTokens, cssName } from '../tokens/tokens';

// One circle, always shown the same way: its colour, its icon and its name together (IKI-53-R4, IKI-53-R9).
// `compact` shows the colour and the icon only, where there is no room for the name; the name is still read out.
// `label` gives the circle another name, as an anti circle has (IKI-60-R4). The colour and the icon stay.
const props = defineProps<{ circle: Circle; compact?: boolean; label?: string }>();

const colours = computed(() => ({
  background: `var(${cssName(circleTokens[props.circle].colour)})`,
  color: `var(${cssName(circleTokens[props.circle].text)})`,
}));
</script>

<template>
  <span class="badge" :class="{ compact }" :style="colours">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path v-if="circle === 'love'" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.200 2.800 4.500 6.400 4.500c2 0 3.600 1 4.600 2.600 1-1.600 2.600-2.600 4.600-2.600 3.600 0 5.500 3.700 4 7.200C19.500 16.400 12 21 12 21z" />
      <path v-else-if="circle === 'good'" d="M12 2.500l2.900 6.200 6.700.800-5 4.600 1.400 6.700L12 17.400 5.900 20.800l1.400-6.700-5-4.600 6.700-.800z" />
      <path v-else-if="circle === 'needs'" d="M12 2a10 10 0 100 20 10 10 0 000-20zm6.900 6h-2.900a15 15 0 00-1.300-3.400A8 8 0 0118.900 8zM12 4c.800 1.100 1.500 2.500 1.900 4h-3.800c.400-1.500 1.100-2.900 1.900-4zM4.300 14a8 8 0 010-4h3.400a16 16 0 000 4zm.800 2h2.900c.300 1.200.800 2.400 1.300 3.400A8 8 0 015.100 16zm2.900-8H5.100a8 8 0 014.200-3.400C8.800 5.600 8.300 6.800 8 8zm4 12c-.800-1.100-1.500-2.500-1.900-4h3.800c-.400 1.500-1.100 2.900-1.900 4zm2.300-6H9.700a14 14 0 010-4h4.600a14 14 0 010 4zm.400 5.400c.500-1 1-2.200 1.300-3.400h2.900a8 8 0 01-4.200 3.400zm1.600-5.400a16 16 0 000-4h3.400a8 8 0 010 4z" />
      <path v-else d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 15v1.500h-2V17a4 4 0 01-3-2.600l1.800-.700c.300.900 1 1.500 2.200 1.500 1 0 1.700-.400 1.700-1.100 0-.600-.400-1-1.900-1.400-1.900-.500-3.400-1.200-3.400-3.100 0-1.500 1.100-2.600 2.600-3V5.500h2V7a3.600 3.600 0 012.600 2.200l-1.700.800c-.300-.700-.900-1.200-1.800-1.200-.900 0-1.500.400-1.500 1 0 .600.500.900 2 1.300 2 .500 3.300 1.300 3.300 3.200 0 1.600-1.200 2.700-2.900 3z" />
    </svg>
    <span :class="{ unseen: compact }">{{ label ?? messages.circles[circle] }}</span>
  </span>
</template>

<style scoped>
.badge { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2); font-weight: 600;
  border: var(--border-thin) solid var(--colour-outline); border-radius: var(--radius-pill); }
.icon { width: var(--size-icon); height: var(--size-icon); flex: none; fill: currentColor; }
.badge.compact { padding: var(--space-1); }
</style>
