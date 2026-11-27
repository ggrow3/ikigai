import { defineStore } from 'pinia';

export type PreviewWidth = 'phone' | 'tablet' | 'desktop';

/** How wide the gallery shows a screen (IKI-51-R12). */
export const useGalleryStore = defineStore('gallery', {
  state: () => ({ width: 'desktop' as PreviewWidth }),
  actions: {
    showAt(width: PreviewWidth) {
      this.width = width;
    },
  },
});
