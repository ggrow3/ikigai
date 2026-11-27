import { defineStore } from 'pinia';

/** What the whole application knows about how it was started. */
export const useAppStore = defineStore('app', {
  state: () => ({ demo: true }),
  actions: {
    started(settings: { demo: boolean }) {
      this.demo = settings.demo;
    },
  },
});
