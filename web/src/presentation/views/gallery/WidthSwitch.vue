<script setup lang="ts">
import { useGalleryStore, type PreviewWidth } from '@/application/stores/galleryStore';
import { messages } from '../../i18n/messages.en';

// Switches the gallery between phone, tablet and desktop widths (IKI-51-R12).
const gallery = useGalleryStore();
const text = messages.gallery;
const widths: PreviewWidth[] = ['phone', 'tablet', 'desktop'];
</script>

<template>
  <div class="switch" role="group" :aria-label="text.width">
    <span class="muted small">{{ text.width }}</span>
    <button v-for="width in widths" :key="width" type="button" :aria-pressed="gallery.width === width" @click="gallery.showAt(width)">
      {{ text.widths[width] }}
    </button>
  </div>
</template>

<style scoped>
.switch { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
button { font: inherit; font-size: var(--type-small); color: var(--colour-ink); background: var(--colour-surface); cursor: pointer;
  border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-pill); padding: var(--space-1) var(--space-3); }
button[aria-pressed='true'] { font-weight: 600; border-color: var(--colour-ink); box-shadow: inset 0 0 0 var(--border-thin) var(--colour-ink); }
</style>
