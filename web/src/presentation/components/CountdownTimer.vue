<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { messages } from '../i18n/messages.en';

// The time left in a phase, counted down once a second from the deadline the server gave (IKI-19-R6, IKI-21-R2).
// The server decides when the phase ends; this only shows it.
const props = defineProps<{
  /** When the phase ends, in UTC. */
  deadline: string | null;
}>();

const text = messages.room;
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 1000)));
onBeforeUnmount(() => clearInterval(timer));

const left = computed(() => (props.deadline ? Math.max(0, Math.ceil((Date.parse(props.deadline) - now.value) / 1000)) : null));
</script>

<template>
  <span v-if="left !== null" class="timer" role="timer">{{ left > 0 ? text.timeLeft(Math.floor(left / 60), left % 60) : text.timeUp }}</span>
</template>

<style scoped>
.timer { display: inline-block; font-weight: 700; font-variant-numeric: tabular-nums; padding: var(--space-1) var(--space-3); background: var(--colour-surface);
  border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-pill); }
</style>
