<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { regionOf } from '@/application/queries/room';
import type { RoomView } from '@/domain/match/roomView';
import AppButton from '../../components/AppButton.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import RegionDots from '../../components/RegionDots.vue';
import { messages } from '../../i18n/messages.en';

// One player's board shown to everyone (IKI-23): their diagram, drawn by the same component as the solo results,
// and each chosen card with its region, its votes and, where the room shows them, its author. The host moves on.
const props = defineProps<{ room: RoomView }>();
const emit = defineEmits<{ next: []; removeCard: [cardId: string] }>();

const text = messages.room.reveal;
const cards = computed(() => (props.room.reveal?.cards ?? []).map((card) => ({ ...card, region: regionOf(card.circles)! })).filter((card) => card.region));
const selected = ref<string | null>(null);
watch(() => props.room.reveal?.subjectId, () => (selected.value = null));
const shown = computed(() => (selected.value ? cards.value.filter((card) => card.region.key === selected.value) : cards.value));
const last = computed(() => props.room.reveal?.boardNumber === props.room.reveal?.boardCount);
</script>

<template>
  <section v-if="room.reveal" class="stack">
    <div>
      <p class="muted small">{{ text.board(room.reveal.boardNumber, room.reveal.boardCount) }}</p>
      <h1 tabindex="-1">{{ text.title(room.nameOf(room.reveal.subjectId)) }}</h1>
    </div>

    <p v-if="cards.length === 0" class="panel">{{ text.noCards(room.nameOf(room.reveal.subjectId)) }}</p>
    <div v-else class="columns">
      <IkigaiDiagram :cards="cards" :selected="selected" @select="selected = selected === $event ? null : $event" />
      <div class="panel" aria-live="polite">
        <h2>{{ selected ? regionOf(selected.split('+') as never)?.name : text.cardsTitle }}</h2>
        <p v-if="shown.length === 0" class="muted">{{ messages.solo.results.noCards }}</p>
        <ul class="plain list">
          <li v-for="card in shown" :key="card.cardId">
            <p class="words">{{ card.text }}</p>
            <p class="small where"><RegionDots :circles="card.circles" />{{ card.region.name }}</p>
            <p class="small muted">
              {{ text.votes(card.funniestVotes, card.accurateVotes) }}<template v-if="card.authorId"> · {{ text.by(room.nameOf(card.authorId)) }}</template>
            </p>
            <AppButton v-if="room.isHost" :aria-label="messages.room.voting.removeFor(card.text)" @click="emit('removeCard', card.cardId)">{{ messages.room.voting.remove }}</AppButton>
          </li>
        </ul>
      </div>
    </div>

    <div class="actions">
      <AppButton v-if="room.isHost" kind="primary" @click="emit('next')">{{ last ? text.scores : text.next }}</AppButton>
      <p v-else role="status">{{ text.waiting(room.host?.displayName ?? '') }}</p>
    </div>
  </section>
</template>

<style scoped>
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
.list { display: grid; gap: var(--space-3); margin-top: var(--space-3); }
.list li { display: grid; gap: var(--space-1); justify-items: start; border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-3); }
.words { font-weight: 700; overflow-wrap: anywhere; }
.where { display: flex; align-items: center; gap: var(--space-2); }
</style>
