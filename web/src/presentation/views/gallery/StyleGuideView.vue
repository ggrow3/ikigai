<script setup lang="ts">
import { ref } from 'vue';
import { sampleResults } from '@/application/queries/soloResults';
import AppButton from '../../components/AppButton.vue';
import CardKindIcon from '../../components/CardKindIcon.vue';
import CardList from '../../components/CardList.vue';
import { cardKinds } from '../../components/cardKinds';
import CircleBadge from '../../components/CircleBadge.vue';
import CircleToggles from '../../components/CircleToggles.vue';
import CountdownTimer from '../../components/CountdownTimer.vue';
import DemoMarker from '../../components/DemoMarker.vue';
import GameCard from '../../components/GameCard.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import RegionDots from '../../components/RegionDots.vue';
import { messages } from '../../i18n/messages.en';
import { contrast } from '../../tokens/contrast';
import { blend, circleTokens, cssName, tokens, type TokenName } from '../../tokens/tokens';
import PreviewFrame from './PreviewFrame.vue';
import WidthSwitch from './WidthSwitch.vue';

// Every design token and every shared component, side by side (IKI-53-R13, IKI-53-R14).
const text = messages.styleGuide;
const sampleDeadline = new Date(Date.now() + 272_000).toISOString();
const sampleCircles =ref<(keyof typeof circleTokens)[]>(['love', 'paid']);
const sample = sampleResults([
  { text: text.sampleCards[0]!, circles: ['love', 'good'] },
  { text: text.sampleCards[1]!, circles: ['love', 'good'], source: 'own' },
  { text: text.sampleCards[2]!, circles: ['love', 'good'], source: 'friend' },
  { text: text.sampleCards[0]!, circles: ['love', 'good', 'needs', 'paid'] },
]);
const passion = sample.groups.get('love+good')!;
const sampleDiagramCards = [...sample.groups.values()].flatMap((group) => group.cards.map(() => ({ region: group.region })));
const sampleSelected = ref('love+good');
const names = Object.keys(tokens) as TokenName[];
const starting = (prefix: string) => names.filter((n) => n.startsWith(prefix));
const variable = (name: TokenName) => `var(${cssName(name)})`;

type CircleName = keyof typeof circleTokens;
const circles = Object.keys(circleTokens) as CircleName[];
const circleRows = circles.map((circle) => ({
  circle,
  colour: circleTokens[circle].colour,
  text: circleTokens[circle].text,
  ratio: contrast(tokens[circleTokens[circle].text], tokens[circleTokens[circle].colour]),
}));

// Every way the four circles can overlap: 15 in all, from one circle alone to all four.
const regions = Array.from({ length: 15 }, (_, i) => circles.filter((_, bit) => (i + 1) & (1 << bit)))
  .sort((a, b) => a.length - b.length)
  .map((members) => ({
    key: members.join('+'),
    label: members.map((c) => messages.circles[c]).join(' + '),
    colour: blend(members.map((c) => tokens[circleTokens[c].colour])),
  }));
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p class="narrow">{{ text.intro }}</p>
    <WidthSwitch />
    <PreviewFrame>
      <div class="stack">
        <section class="panel stack" aria-labelledby="sg-circles">
          <h2 id="sg-circles">{{ text.circles }}</h2>
          <p class="muted">{{ text.circlesText }}</p>
          <ul class="rows">
            <li v-for="row in circleRows" :key="row.circle" class="row">
              <CircleBadge :circle="row.circle" />
              <code>{{ row.colour }}</code>
              <code>{{ row.text }}</code>
              <span class="small">{{ text.contrast(row.ratio) }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-regions">
          <h2 id="sg-regions">{{ text.regions }}</h2>
          <p class="muted">{{ text.regionsText }}</p>
          <ul class="swatches">
            <li v-for="region in regions" :key="region.key" class="swatch">
              <span class="chip round" :style="{ background: region.colour }"></span>
              <span class="small">{{ region.label }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-colours">
          <h2 id="sg-colours">{{ text.colours }}</h2>
          <ul class="swatches">
            <li v-for="name in starting('colour.')" :key="name" class="swatch">
              <span class="chip" :style="{ background: variable(name) }"></span>
              <code>{{ name }}</code>
              <span class="muted small">{{ tokens[name] }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-type">
          <h2 id="sg-type">{{ text.type }}</h2>
          <ul class="rows">
            <li v-for="name in starting('type.').filter((n) => n !== 'type.family' && n !== 'type.root')" :key="name" class="row">
              <span :style="{ fontSize: variable(name) }">{{ text.typeSample }}</span>
              <code>{{ name }}</code>
              <span class="muted small">{{ tokens[name] }}</span>
            </li>
            <li class="row"><code>type.family</code><span class="muted small">{{ tokens['type.family'] }}</span></li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-spacing">
          <h2 id="sg-spacing">{{ text.spacing }}</h2>
          <ul class="rows">
            <li v-for="name in starting('space.')" :key="name" class="row">
              <span class="bar" :style="{ width: variable(name) }"></span>
              <code>{{ name }}</code>
              <span class="muted small">{{ tokens[name] }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-radius">
          <h2 id="sg-radius">{{ text.radius }}</h2>
          <ul class="swatches">
            <li v-for="name in [...starting('radius.'), ...starting('border.')]" :key="name" class="swatch">
              <span v-if="name.startsWith('radius.')" class="chip outlined" :style="{ borderRadius: variable(name) }"></span>
              <span v-else class="chip" :style="{ border: `${variable(name)} solid ${variable('colour.ink')}` }"></span>
              <code>{{ name }}</code>
              <span class="muted small">{{ tokens[name] }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-other">
          <h2 id="sg-other">{{ text.sizes }} · {{ text.motion }}</h2>
          <ul class="rows">
            <li v-for="name in [...starting('size.'), ...starting('motion.'), ...starting('shadow.')]" :key="name" class="row">
              <code>{{ name }}</code>
              <span class="muted small">{{ tokens[name] }}</span>
            </li>
          </ul>
        </section>

        <section class="panel stack" aria-labelledby="sg-components">
          <h2 id="sg-components">{{ text.components }}</h2>
          <h3><code>AppButton</code></h3>
          <p class="line">
            <AppButton kind="primary">{{ text.primary }}</AppButton>
            <AppButton>{{ text.quiet }}</AppButton>
            <AppButton disabled>{{ text.disabled }}</AppButton>
          </p>
          <h3><code>CircleBadge</code></h3>
          <p class="line"><CircleBadge v-for="circle in circles" :key="circle" :circle="circle" /></p>
          <h3><code>CardKindIcon</code></h3>
          <ul class="plain line card-kinds">
            <li v-for="kind in cardKinds" :key="kind" class="card-kind"><CardKindIcon :kind="kind" />{{ text.cardKinds[kind] }}</li>
          </ul>
          <h3><code>CountdownTimer</code></h3>
          <p class="line"><CountdownTimer :deadline="sampleDeadline" /></p>
          <h3><code>DemoMarker</code></h3>
          <p class="line"><DemoMarker /></p>
          <h3><code>GameCard</code> · <code>CircleToggles</code></h3>
          <GameCard kind="deck" :kicker="text.cardKicker" :title="text.cardSample">
            <CircleToggles v-model="sampleCircles" :legend="text.togglesNote" />
          </GameCard>
          <h3><code>RegionDots</code></h3>
          <p class="line"><RegionDots :circles="['love']" /><RegionDots :circles="['love', 'good']" /><RegionDots :circles="['love', 'good', 'needs', 'paid']" /></p>
          <h3><code>CardList</code></h3>
          <div class="narrow"><CardList :cards="passion.cards" /></div>
          <h3><code>IkigaiDiagram</code></h3>
          <p class="muted">{{ text.diagramNote }}</p>
          <div class="narrow"><IkigaiDiagram :cards="sampleDiagramCards" :selected="sampleSelected" @select="sampleSelected = $event" /></div>
        </section>
      </div>
    </PreviewFrame>
  </section>
</template>

<style scoped>
ul { list-style: none; padding: 0; margin-bottom: 0; }
code { font-size: var(--type-small); overflow-wrap: anywhere; }
.rows { display: grid; gap: var(--space-3); }
.row { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2) var(--space-4); }
.swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--size-tile), 1fr)); gap: var(--space-4); }
.swatch { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
.chip { display: block; width: var(--size-swatch); height: var(--size-swatch); border: var(--border-thin) solid var(--colour-outline); border-radius: var(--radius-control); }
.chip.round { border-radius: var(--radius-pill); }
.chip.outlined { background: var(--colour-background); border-width: var(--border-thick); }
.bar { display: block; height: var(--space-4); background: var(--colour-ink); border-radius: var(--border-thick); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
.card-kind { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 600; }
</style>
