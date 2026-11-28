import { defineStore } from 'pinia';
import { shallowRef } from 'vue';
import { defaultPrintOptions, type PrintOptions } from '@/domain/print/printPlan';

/** Holds what the host has chosen on the print page (IKI-39). Only the use cases change it (IKI-34-R22). */
export const usePrintStore = defineStore('print', () => {
  const options = shallowRef<PrintOptions>(defaultPrintOptions(''));
  function replace(next: PrintOptions) {
    options.value = next;
  }
  return { options, replace };
});
