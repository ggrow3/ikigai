<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppButton from '../../components/AppButton.vue';
import { plannedScreens } from '../../gallery/screens';
import { galleryStates } from '../../gallery/states';
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';
import NotFoundView from '../NotFoundView.vue';
import PreviewFrame from './PreviewFrame.vue';
import WidthSwitch from './WidthSwitch.vue';

// One screen of the game shown on its own, with sample data, in each of its states (IKI-51-R10, IKI-51-R11).
// Until its slice builds it, a placeholder stands in.
const props = defineProps<{ id: string }>();
const text = messages.gallery;
const screen = computed(() => plannedScreens.find((s) => s.id === props.id));
const states = computed(() => galleryStates[props.id] ?? []);
const shown = ref(0);
watch(() => props.id, () => (shown.value = 0));
const state = computed(() => states.value[shown.value]);
</script>

<template>
  <NotFoundView v-if="!screen" />
  <section v-else class="stack">
    <div class="bar">
      <AppButton to="/gallery">{{ messages.notBuilt.back }}</AppButton>
      <WidthSwitch />
    </div>
    <div v-if="states.length > 0" class="states" role="group" :aria-label="text.states">
      <span class="muted small">{{ text.states }}</span>
      <button v-for="(s, index) in states" :key="s.name" type="button" :aria-pressed="index === shown" @click="shown = index">{{ s.name }}</button>
    </div>
    <PreviewFrame>
      <component :is="state.component" v-if="state" :key="`${id}-${shown}`" v-bind="state.props" />
      <NotBuiltPanel v-else :title="screen.title" :slice="screen.slice" :tickets="screen.tickets" back-to="/gallery" :back-label="messages.notBuilt.back" />
    </PreviewFrame>
  </section>
</template>

<style scoped>
.bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3); }
.states { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.states button { font: inherit; font-size: var(--type-small); color: var(--colour-ink); background: var(--colour-surface); cursor: pointer;
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-1) var(--space-3); }
.states button[aria-pressed='true'] { font-weight: 600; border-color: var(--colour-ink); box-shadow: inset 0 0 0 var(--border-thin) var(--colour-ink); }
</style>
