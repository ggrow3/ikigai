<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import AppButton from '../../components/AppButton.vue';
import GameCard from '../../components/GameCard.vue';
import { messages } from '../../i18n/messages.en';

// The two moments of a friend round when the device changes hands (IKI-7-R1, IKI-7-R5): handing it to the
// friend, and the friend handing it back. Neither shows the player's cards (IKI-7-R2).
defineProps<{
  step: 'handover' | 'handback';
  /** How many questions the friend will answer, or how many cards the friend wrote. */
  count: number;
}>();
defineEmits<{ start: []; cancel: []; review: [] }>();

const text = messages.solo.friend;
const root = ref<HTMLElement | null>(null);
onMounted(async () => {
  await nextTick();
  root.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
});
</script>

<template>
  <section ref="root" class="pass">
    <h1 class="hidden">{{ text.kicker }}</h1>
    <GameCard v-if="step === 'handover'" :kicker="text.kicker" :title="text.handover">
      <p class="words">{{ text.handoverText(count) }}</p>
      <div class="actions">
        <AppButton kind="primary" @click="$emit('start')">{{ text.start }}</AppButton>
        <AppButton @click="$emit('cancel')">{{ text.cancel }}</AppButton>
      </div>
    </GameCard>
    <GameCard v-else :kicker="text.kicker" :title="text.handback">
      <p class="words">{{ text.wrote(count) }}</p>
      <div class="actions"><AppButton kind="primary" @click="$emit('review')">{{ text.review }}</AppButton></div>
    </GameCard>
  </section>
</template>

<style scoped>
.hidden { position: absolute; width: var(--border-thin); height: var(--border-thin); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.pass { text-align: center; }
.words { margin-top: var(--space-3); }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin-top: var(--space-5); }
</style>
