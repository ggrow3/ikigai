<script setup lang="ts">
import { computed } from 'vue';
import { plannedScreens } from '../../gallery/screens';
import { messages } from '../../i18n/messages.en';
import NotBuiltPanel from '../NotBuiltPanel.vue';
import NotFoundView from '../NotFoundView.vue';
import PreviewFrame from './PreviewFrame.vue';
import WidthSwitch from './WidthSwitch.vue';

// One screen of the game shown on its own. Until its slice builds it, a placeholder stands in.
const props = defineProps<{ id: string }>();
const screen = computed(() => plannedScreens.find((s) => s.id === props.id));
</script>

<template>
  <NotFoundView v-if="!screen" />
  <section v-else class="stack">
    <WidthSwitch />
    <PreviewFrame>
      <NotBuiltPanel :title="screen.title" :slice="screen.slice" :tickets="screen.tickets" back-to="/gallery" :back-label="messages.notBuilt.back" />
    </PreviewFrame>
  </section>
</template>
