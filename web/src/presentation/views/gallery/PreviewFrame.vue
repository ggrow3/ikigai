<script setup lang="ts">
import { useGalleryStore } from '@/application/stores/galleryStore';

// Holds what the gallery shows at the width chosen with the switch (IKI-51-R12).
const gallery = useGalleryStore();
</script>

<template>
  <div class="frame" :class="gallery.width"><slot /></div>
</template>

<style scoped>
.frame { margin: 0 auto; width: 100%; transition: max-width var(--motion-slow); }
.frame.phone { max-width: var(--size-phone); }
.frame.tablet { max-width: var(--size-tablet); }
.frame.phone, .frame.tablet { border: var(--border-thin) dashed var(--colour-muted); border-radius: var(--radius-card); padding: var(--space-3); }
</style>
