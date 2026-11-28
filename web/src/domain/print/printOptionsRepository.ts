import type { PrintOptions } from './printPlan';

/**
 * Where the host's last print options are kept on this device (IKI-39-R8). What comes back is whatever was kept,
 * or null; it is cleaned before it is used. The infrastructure layer implements it.
 */
export interface PrintOptionsRepository {
  load(): unknown;
  save(options: PrintOptions): void;
}
