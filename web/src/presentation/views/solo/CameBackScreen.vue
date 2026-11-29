<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import CircleBadge from '../../components/CircleBadge.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';

// The card that came back from the dock, before the last island (IKI-62-R18 to IKI-62-R20). If the player takes
// it aboard, the questions of the islands it missed are answered here, at once. The screen only shows and asks.
const props = defineProps<{
  card: string;
  /** The circles of the islands already visited, in their order. */
  circles: Circle[];
}>();
const emit = defineEmits<{ take: [circles: Circle[]]; letGo: [] }>();

const text = messages.solo.voyage.back;
const questions = messages.solo.voyage.island.questions;
const ticked = ref<Circle[]>([]);
const root = ref<HTMLElement | null>(null);

function take() {
  emit('take', props.circles.filter((circle) => ticked.value.includes(circle)));
}

onMounted(async () => {
  await nextTick();
  root.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
});
</script>

<template>
  <section ref="root" class="back">
    <h1 class="unseen">{{ text.heading }}</h1>
    <GameCard kind="look" :kicker="text.kicker" :title="card">
      <p class="words">{{ text.text }}</p>
      <fieldset class="missed">
        <legend>{{ text.ask }}</legend>
        <label v-for="circle in circles" :key="circle" class="option">
          <input v-model="ticked" type="checkbox" :value="circle" />
          <CircleBadge :circle="circle" compact />
          <span>{{ questions[circle] }}</span>
        </label>
      </fieldset>
      <div class="actions">
        <AppButton kind="primary" @click="take">{{ text.take }}</AppButton>
        <AppButton @click="emit('letGo')">{{ text.letGo }}</AppButton>
      </div>
    </GameCard>
  </section>
</template>

<style scoped>
.words { margin-top: var(--space-3); }
.missed { border: 0; padding: 0; margin: var(--space-5) 0 0; min-width: 0; display: grid; gap: var(--space-2); }
legend { padding: 0; font-weight: 600; margin-bottom: var(--space-2); }
.option { display: flex; align-items: center; gap: var(--space-2); font-weight: 600; line-height: 1.25; border: var(--border-thick) solid var(--colour-line);
  border-radius: var(--radius-control); padding: var(--space-3); cursor: pointer; transition: border-color var(--motion-fast); }
.option:hover, .option:has(input:checked) { border-color: var(--colour-ink); }
.option input { flex: none; width: var(--size-icon); height: var(--size-icon); accent-color: var(--colour-ink); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
</style>
