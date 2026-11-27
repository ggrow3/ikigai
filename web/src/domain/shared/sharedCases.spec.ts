// @vitest-environment node
// Requirements: IKI-28-R5, IKI-34-R11
// The Shared Kernel exists in TypeScript and in C#. Both sides read shared/rule-cases.json, so that they stay the same.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CardText } from './cardText';
import type { Circle } from './circle';
import { CircleSet } from './circleSet';
import { Region } from './region';

const cases = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../shared/rule-cases.json', import.meta.url).href), 'utf8')) as {
  regions: { circles: Circle[]; key: string; name: string }[];
  cardText: { raw: string; clean: string | null }[];
};

describe('the rules shared with the server', () => {
  it('name all 15 regions as the shared cases do (IKI-34-R11)', () => {
    expect(cases.regions).toHaveLength(15);
    for (const item of cases.regions) {
      const set = CircleSet.of(item.circles);
      expect(set.key).toBe(item.key);
      expect(Region.from(set).name).toBe(item.name);
    }
  });

  it('clean card text as the shared cases do (IKI-34-R11)', () => {
    for (const item of cases.cardText) {
      expect(CardText.isValid(item.raw), JSON.stringify(item.raw)).toBe(item.clean !== null);
      if (item.clean !== null) expect(CardText.create(item.raw).value).toBe(item.clean);
    }
  });
});
