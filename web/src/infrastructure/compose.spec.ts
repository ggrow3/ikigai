// Requirements: IKI-30-R7, IKI-30-R11, IKI-51-R4
import { describe, expect, it } from 'vitest';
import { compose } from './compose';

describe('compose', () => {
  it('runs in demo mode unless demo mode is turned off', () => {
    expect(compose({}).demo).toBe(true);
    expect(compose({ VITE_DEMO: 'true' }).demo).toBe(true);
    expect(compose({ VITE_DEMO: '' }).demo).toBe(true);
    expect(compose({ VITE_DEMO: 'false' }).demo).toBe(false);
  });

  it('reads the two base addresses from the build-time settings', () => {
    expect(compose({ VITE_API_BASE_URL: 'https://api.example', VITE_HUB_BASE_URL: 'https://hub.example' })).toEqual({
      demo: true, apiBaseUrl: 'https://api.example', hubBaseUrl: 'https://hub.example' });
    expect(compose({})).toEqual({ demo: true, apiBaseUrl: '', hubBaseUrl: '' });
  });
});
