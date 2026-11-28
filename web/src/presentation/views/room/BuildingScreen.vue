<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Refusal } from '@/application/stores/roomStore';
import type { RoomView } from '@/domain/match/roomView';
import type { Circle } from '@/domain/shared/circle';
import AppButton from '../../components/AppButton.vue';
import CircleBadge from '../../components/CircleBadge.vue';
import CircleToggles from '../../components/CircleToggles.vue';
import CountdownTimer from '../../components/CountdownTimer.vue';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import { messages } from '../../i18n/messages.en';
import ProgressList from './ProgressList.vue';

// The building round (IKI-20): the cards written about the player, each with the four circle toggles of the solo
// game, a live preview of their diagram and the number of choices left. Authors are not shown: they are not sent.
const props = defineProps<{ room: RoomView; error: Refusal | null }>();
const emit = defineEmits<{ place: [cardId: string, circles: Circle[]]; submit: [] }>();

const text = messages.room.building;
const selected = ref<string | null>(null);
const preview = computed(() => props.room.chosenCards.map((card) => ({ region: { key: card.circles.join('+') } })));
const limitReached = computed(() => props.error?.errorCode === 'ChoiceLimitReached');
</script>

<template>
  <section class="stack">
    <div class="head">
      <h1 tabindex="-1">{{ text.title }}</h1>
      <CountdownTimer :deadline="room.deadline" />
    </div>

    <p v-if="room.hand.length === 0" class="panel">{{ text.empty }}</p>
    <template v-else>
      <p>{{ text.intro }}</p>
      <div class="columns">
        <ul class="plain hand">
          <li v-for="card in room.hand" :key="card.cardId" class="panel" :class="{ chosen: card.circles.length > 0 }">
            <h2 class="words">{{ card.text }}</h2>
            <!-- In Duo the author is known and is said (IKI-40-R7). In the other variants the server sends none. -->
            <p v-if="card.authorId" class="muted small">{{ messages.room.reveal.by(room.nameOf(card.authorId)) }}</p>
            <p class="hint muted small">{{ text.suggested }} <CircleBadge :circle="card.suggestedCircle" /></p>
            <CircleToggles :model-value="[...card.circles]" :legend="text.whichCircles" :disabled="room.boardSubmitted"
              @update:model-value="(circles) => emit('place', card.cardId, circles)" />
          </li>
        </ul>

        <div class="side stack">
          <p class="left" role="status">{{ text.choices(room.choicesLeft, room.choiceLimit) }}</p>
          <p v-if="limitReached" class="alert" role="alert">{{ text.limitReached(room.choiceLimit) }}</p>
          <div class="panel">
            <h2>{{ text.preview }}</h2>
            <IkigaiDiagram :cards="preview" :selected="selected" @select="selected = $event" />
          </div>
          <div class="actions">
            <p v-if="room.boardSubmitted" role="status">{{ text.submitted }}</p>
            <AppButton v-else kind="primary" @click="emit('submit')">{{ text.submit }}</AppButton>
          </div>
        </div>
      </div>
    </template>

    <ProgressList :room="room" :title="text.progressTitle" :count="text.progress" :done-word="text.isDone" />
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
.hand { display: grid; gap: var(--space-3); }
.hand li.chosen { border-color: var(--colour-ink); box-shadow: inset 0 0 0 var(--border-thin) var(--colour-ink); }
.words { overflow-wrap: anywhere; }
.hint { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); margin-top: var(--space-2); }
.side { position: sticky; top: var(--space-4); }
.left { font-weight: 700; font-size: var(--type-card); }
</style>
