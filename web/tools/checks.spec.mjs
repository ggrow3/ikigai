// Requirements: IKI-30-R2, IKI-30-R3, IKI-34-R14, IKI-34-R15, IKI-34-R22, IKI-53-R2, IKI-53-R3
import { describe, expect, it } from 'vitest';
import { findLayerViolations, findLiteralStyles, layerOf } from './checks.mjs';

describe('layerOf', () => {
  it('names the layer and, in the domain, the context a file belongs to', () => {
    expect(layerOf('src/domain/shared/circle.ts')).toBe('domain/shared');
    expect(layerOf('src/domain/match/roomView.ts')).toBe('domain/match');
    expect(layerOf('src/application/useCases/placeCard.ts')).toBe('application');
    expect(layerOf('src/infrastructure/compose.ts')).toBe('infrastructure');
    expect(layerOf('src/presentation/views/HomeView.vue')).toBe('presentation');
    expect(layerOf('src/data/deck.ts')).toBe('data');
    expect(layerOf('src\\presentation\\tokens\\tokens.ts')).toBe('presentation');
  });

  it('gives the start-up files no layer, since they wire the layers together', () => {
    expect(layerOf('src/main.ts')).toBe(null);
    expect(layerOf('src/App.vue')).toBe(null);
  });
});

describe('findLayerViolations', () => {
  const check = (file, source) => findLayerViolations(file, source).map((v) => v.message);

  it('lets each layer import what the dependency diagram allows', () => {
    expect(check('src/domain/reflection/soloGame.ts', "import { circles } from '../shared/circle';\nimport { deck } from '@/data/deck';")).toEqual([]);
    expect(check('src/domain/match/roomView.ts', "import type { Circle } from '@/domain/shared/circle';")).toEqual([]);
    expect(check('src/application/useCases/placeCard.ts', "import { RoomView } from '@/domain/match/roomView';\nimport { useRoomStore } from '../stores/roomStore';\nimport { defineStore } from 'pinia';")).toEqual([]);
    expect(check('src/infrastructure/compose.ts', "import type { MatchGateway } from '@/domain/match/matchGateway';\nimport { useRoomStore } from '@/application/stores/roomStore';")).toEqual([]);
    expect(check('src/presentation/views/HomeView.vue', "<script setup lang=\"ts\">\nimport { ref } from 'vue';\nimport { useRoomStore } from '@/application/stores/roomStore';\nimport type { Circle } from '@/domain/shared/circle';\nimport AppButton from '../components/AppButton.vue';\n</script>")).toEqual([]);
  });

  it('stops the domain importing a framework or another layer (IKI-30-R3, IKI-34-R14)', () => {
    expect(check('src/domain/shared/circle.ts', "import { ref } from 'vue';")).toEqual(['domain/shared may not import vue']);
    expect(check('src/domain/shared/circle.ts', "import { defineStore } from 'pinia';")).toEqual(['domain/shared may not import pinia']);
    expect(check('src/domain/reflection/soloGame.ts', "import { useSoloStore } from '@/application/stores/soloStore';")).toEqual(['domain/reflection may not import from application']);
    expect(check('src/domain/reflection/soloGame.ts', "import { api } from '../../infrastructure/apiClient';")).toEqual(['domain/reflection may not import from infrastructure']);
    expect(check('src/domain/match/roomView.ts', "import x from '@/presentation/tokens/tokens';")).toEqual(['domain/match may not import from presentation']);
  });

  it('stops one context importing another, except the shared kernel (IKI-34-R15)', () => {
    expect(check('src/domain/match/roomView.ts', "import { SoloGame } from '../reflection/soloGame';")).toEqual(['domain/match may not import from domain/reflection']);
    expect(check('src/domain/shared/region.ts', "import { PlayerId } from '@/domain/identity/playerId';")).toEqual(['domain/shared may not import from domain/identity']);
    expect(check('src/domain/match/roomView.ts', "import { deck } from '@/data/deck';")).toEqual(['domain/match may not import from data']);
  });

  it('stops the domain touching the browser or the network (IKI-30-R3)', () => {
    expect(check('src/domain/reflection/soloGame.ts', 'const saved = localStorage.getItem("x");')).toEqual(['domain/reflection may not use localStorage']);
    expect(check('src/domain/match/roomView.ts', 'await fetch("/api");\nwindow.alert(1);\ndocument.title = "x";')).toEqual([
      'domain/match may not use fetch', 'domain/match may not use window', 'domain/match may not use document']);
    expect(check('src/domain/match/roomView.ts', '// fetches nothing; the refetch flag\nconst refetch = true; const windowed = 1;')).toEqual([]);
  });

  it('stops the application layer reaching past the domain', () => {
    expect(check('src/application/useCases/placeCard.ts', "import { gateway } from '@/infrastructure/signalRMatchGateway';")).toEqual(['application may not import from infrastructure']);
    expect(check('src/application/stores/roomStore.ts', "import C from '@/presentation/components/AppButton.vue';")).toEqual(['application may not import from presentation']);
  });

  it('stops screens reaching the outside world or the rules directly (IKI-30-R4, IKI-34-R22)', () => {
    expect(check('src/presentation/views/RoomView.vue', "import { api } from '@/infrastructure/apiClient';")).toEqual(['presentation may not import from infrastructure']);
    expect(check('src/presentation/views/RoomView.vue', "import { circles } from '@/domain/shared/circle';")).toEqual(['presentation may import only types from the domain (domain/shared)']);
    expect(check('src/presentation/views/RoomView.vue', 'const r = await fetch("/api/rooms");')).toEqual(['presentation may not use fetch']);
  });

  it('lets data import nothing', () => {
    expect(check('src/data/deck.ts', "import { circles } from '@/domain/shared/circle';")).toEqual(['data may not import from domain/shared']);
  });

  it('leaves the start-up files alone and reports the line of a problem', () => {
    expect(check('src/main.ts', "import { compose } from './infrastructure/compose';\nimport App from './App.vue';")).toEqual([]);
    expect(findLayerViolations('src/domain/shared/circle.ts', "const a = 1;\nimport { ref } from 'vue';")[0]).toMatchObject({ file: 'src/domain/shared/circle.ts', line: 2 });
  });
});

describe('findLiteralStyles', () => {
  const check = (file, source) => findLiteralStyles(file, source).map((v) => v.message);
  const style = (css) => `<template><p>#1 of 20px</p></template>\n<style scoped>\n${css}\n</style>`;

  it('accepts styles that take every value from a token (IKI-53-R2)', () => {
    expect(check('src/presentation/components/AppButton.vue', style(
      '.b { color: var(--colour-ink); padding: var(--space-2) var(--space-4); border: var(--border-thin) solid var(--colour-line);\n' +
      '  border-radius: var(--radius-control); font-size: var(--type-body); margin: 0 auto; width: 100%; flex: 1; line-height: 1.5; opacity: 0.5;\n' +
      '  grid-template-columns: repeat(2, 1fr); transition: opacity var(--motion-fast); font-family: var(--type-family); }\n' +
      '.c { font: inherit; font-weight: 600; }'))).toEqual([]);
  });

  it('names a colour that is not a token (IKI-53-R3)', () => {
    expect(check('src/presentation/components/AppButton.vue', style('.b { color: #2baa8a; }'))).toEqual(['colour #2baa8a is not a token']);
    expect(check('src/presentation/components/AppButton.vue', style('.b { background: rgb(0, 0, 0); border-color: hsl(10 20% 30%); }'))).toEqual([
      'colour rgb( is not a token', 'colour hsl( is not a token']);
    expect(check('src/presentation/components/AppButton.vue', style('.b { color: red; background: white; }'))).toEqual([
      'colour red is not a token', 'colour white is not a token']);
  });

  it('names a size that is not a token (IKI-53-R3)', () => {
    expect(check('src/presentation/views/HomeView.vue', style('.b { padding: 12px; font-size: 1.1rem; gap: 2em; }'))).toEqual([
      'size 12px is not a token', 'size 1.1rem is not a token', 'size 2em is not a token']);
  });

  it('names a font or a duration that is not a token (IKI-53-R3)', () => {
    expect(check('src/presentation/views/HomeView.vue', style('.b { font-family: Arial, sans-serif; transition: opacity 200ms; }'))).toEqual([
      'font-family is not a token', 'duration 200ms is not a token']);
  });

  it('allows widths in a media query, where a variable cannot be used', () => {
    expect(check('src/presentation/views/HomeView.vue', style('@media (max-width: 520px) { .b { padding: var(--space-2); } }'))).toEqual([]);
  });

  it('looks only at styles, and reports the line', () => {
    expect(check('src/presentation/views/HomeView.vue', '<template><p style="x">12px #fff</p></template>\n<script setup lang="ts">const a = "12px";</script>')).toEqual([]);
    expect(findLiteralStyles('src/presentation/views/HomeView.vue', style('.a { margin: 0; }\n.b { margin: 3px; }'))[0]).toMatchObject({ line: 4 });
    expect(check('src/presentation/base.css', '.b { margin: 3px; }')).toEqual(['size 3px is not a token']);
  });

  it('catches a literal in an inline style attribute', () => {
    expect(check('src/presentation/views/HomeView.vue', '<template><p style="color: #fff; margin: 4px">x</p></template>')).toEqual([
      'colour #fff is not a token', 'size 4px is not a token']);
  });

  it('does not look inside the tokens folder, where the values are defined', () => {
    expect(check('src/presentation/tokens/tokens.ts', "export const t = { ink: '#2a211c' };")).toEqual([]);
  });
});
