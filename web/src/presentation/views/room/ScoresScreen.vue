<script setup lang="ts">
import { computed, ref } from 'vue';
import { regionOf, voteCategories } from '@/application/queries/room';
import type { RoomView } from '@/domain/match/roomView';
import AppButton from '../../components/AppButton.vue';
import CardList from '../../components/CardList.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import { messages } from '../../i18n/messages.en';

// The end of a match (IKI-23-R4 to IKI-23-R6): the leaderboard, the winners and the two awards, all as the server
// sent them, and the player's own diagram to print or to save into their solo game.
const props = defineProps<{
  room: RoomView;
  /** How many cards were saved to the solo game, or null while none have been. */
  saved: number | null;
}>();
const emit = defineEmits<{ playAgain: []; saveToSolo: []; leave: [] }>();

const text = messages.room.scores;
const board = computed(() => props.room.myBoard.map((card, index) => ({ id: index + 1, text: card.text, tag: null, region: regionOf(card.circles)! })));
const selected = ref<string | null>(null);
const listed = computed(() => (selected.value ? board.value.filter((card) => card.region.key === selected.value) : board.value));
const awardTitle = { funniest: text.funniestCard, accurate: text.accurateCard };
// Shown where the server sends them: how many cards each player wrote, and their points for each (IKI-40-R23).
const perCard = computed(() => (props.room.scores?.leaderboard ?? []).some((row) => row.cardsWritten !== undefined));
function print() {
  globalThis.print();
}
</script>

<template>
  <section v-if="room.scores" class="stack">
    <h1 tabindex="-1">{{ text.title }}</h1>
    <p v-if="room.winners.length > 0" class="winner">{{ text.winner(room.winners.map((p) => p.displayName)) }}</p>

    <div class="scroll no-print">
      <table>
        <caption class="unseen">{{ text.tableCaption }}</caption>
        <thead>
          <tr><th scope="col">{{ text.rank }}</th><th scope="col" class="name">{{ text.player }}</th><th scope="col">{{ text.fromChoices }}</th>
            <th scope="col">{{ text.fromFunniest }}</th><th scope="col">{{ text.fromAccurate }}</th><th scope="col">{{ text.total }}</th>
            <template v-if="perCard"><th scope="col">{{ text.cardsWritten }}</th><th scope="col">{{ text.perCard }}</th></template></tr>
        </thead>
        <tbody>
          <tr v-for="row in room.scores.leaderboard" :key="row.playerId" :class="{ first: row.winner }">
            <td>{{ row.rank }}</td>
            <th scope="row" class="name">{{ room.nameOf(row.playerId) }} <span v-if="row.playerId === room.me?.playerId" class="muted small">{{ messages.room.you }}</span></th>
            <td>{{ row.fromChoices }}</td><td>{{ row.fromFunniest }}</td><td>{{ row.fromAccurate }}</td><td class="total">{{ row.total }}</td>
            <template v-if="perCard"><td>{{ row.cardsWritten ?? 0 }}</td><td>{{ row.cardsWritten ? row.pointsPerCard : text.noFigure }}</td></template>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="panel stack no-print">
      <h2>{{ text.awards }}</h2>
      <div v-for="category in voteCategories" :key="category">
        <h3>{{ awardTitle[category] }}</h3>
        <p v-if="room.scores.awards[category].length === 0" class="muted">{{ text.noAward }}</p>
        <p v-for="award in room.scores.awards[category]" :key="award.cardId">
          {{ text.award(award.text, room.nameOf(award.subjectId), award.votes) }}<template v-if="award.authorId">, {{ messages.room.reveal.by(room.nameOf(award.authorId)) }}</template>
        </p>
      </div>
    </div>

    <h2>{{ text.yourDiagram }}</h2>
    <p v-if="board.length === 0" class="muted">{{ text.noBoard }}</p>
    <div v-else class="columns">
      <IkigaiDiagram :cards="board" :selected="selected" @select="selected = selected === $event ? null : $event" />
      <div class="panel" aria-live="polite">
        <h3>{{ selected ? listed[0]?.region.name ?? messages.solo.results.noCards : text.yourCards }}</h3>
        <CardList :cards="listed" />
      </div>
    </div>

    <p v-if="saved !== null" role="status" class="alert no-print">{{ text.saved(saved) }} <RouterLink to="/solo/results">{{ text.seeSolo }}</RouterLink></p>
    <div class="actions no-print">
      <AppButton v-if="room.isHost" kind="primary" @click="emit('playAgain')">{{ text.playAgain }}</AppButton>
      <p v-else role="status">{{ text.waiting(room.host?.displayName ?? '') }}</p>
      <AppButton v-if="board.length > 0" :disabled="saved !== null" @click="emit('saveToSolo')">{{ text.save }}</AppButton>
      <AppButton v-if="board.length > 0" @click="print">{{ text.print }}</AppButton>
      <AppButton @click="emit('leave')">{{ messages.room.leave }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
.winner { font-size: var(--type-title); font-weight: 800; }
.scroll { overflow-x: auto; background: var(--colour-surface); border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-card); }
table { width: 100%; border-collapse: collapse; }
th, td { padding: var(--space-2) var(--space-3); text-align: right; border-bottom: var(--border-thin) solid var(--colour-line); font-variant-numeric: tabular-nums; }
thead th { font-size: var(--type-small); color: var(--colour-muted); vertical-align: bottom; }
.name { text-align: left; overflow-wrap: anywhere; }
tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
.first th, .first td { background: var(--colour-background); }
.total { font-weight: 800; }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
</style>
