<script setup lang="ts">
import { onBeforeUnmount, reactive, useId } from 'vue';
import { cardTextMax } from '@/application/queries/cardText';
import type { RoomView } from '@/domain/match/roomView';
import AppButton from '../../components/AppButton.vue';
import CircleBadge from '../../components/CircleBadge.vue';
import CountdownTimer from '../../components/CountdownTimer.vue';
import { messages } from '../../i18n/messages.en';
import ProgressList from './ProgressList.vue';

// The writing round (IKI-19): the player's slots grouped by the person each is about, each with its circle, a
// question and a text field. What is typed is sent a second after the typing stops, or when the field is left
// (IKI-19-R4). Everyone's progress is shown as a count, never as text (IKI-19-R6). With Introductions on, what each
// person said about themselves is shown above their slots (IKI-57-R12).
const props = defineProps<{ room: RoomView }>();
const emit = defineEmits<{ save: [slotId: string, text: string]; ready: [ready: boolean] }>();

const text = messages.room.writing;
const anti = messages.room.anti;
const base = useId();
const drafts = reactive<Record<string, string>>(
  Object.fromEntries(props.room.slotsBySubject.flatMap((group) => group.slots.map((slot) => [slot.slotId, slot.text]))));
const sent = { ...drafts };
const waiting = new Map<string, ReturnType<typeof setTimeout>>();

function send(slotId: string) {
  clearTimeout(waiting.get(slotId));
  waiting.delete(slotId);
  const now = drafts[slotId] ?? '';
  if (now === sent[slotId]) return;
  sent[slotId] = now;
  emit('save', slotId, now);
}
function typed(slotId: string) {
  clearTimeout(waiting.get(slotId));
  waiting.set(slotId, setTimeout(() => send(slotId), 1000));
}
// Nothing typed is lost when the phase ends under the player's hands.
onBeforeUnmount(() => [...waiting.keys()].forEach(send));
</script>

<template>
  <section class="stack">
    <div class="head">
      <h1 tabindex="-1">{{ room.variant === 'Duo' ? text.duoTitle : text.title }}</h1>
      <CountdownTimer :deadline="room.deadline" />
    </div>
    <!-- In Duo there is one other player, who will know who wrote their cards (IKI-40-R7). -->
    <p>{{ room.variant === 'Duo' ? text.duoIntro : text.intro }}</p>

    <div class="columns">
      <div class="stack">
        <fieldset v-for="group in room.slotsBySubject" :key="group.subject.playerId" class="panel stack">
          <legend>{{ text.about(group.subject.displayName) }}</legend>
          <template v-if="room.introductionsOn">
            <div v-if="room.introductionOf(group.subject.playerId).length > 0" class="introduction">
              <h2>{{ text.introductionOf(group.subject.displayName) }}</h2>
              <dl>
                <template v-for="answer in room.introductionOf(group.subject.playerId)" :key="answer.question.questionId">
                  <dt>{{ answer.question.text }}</dt>
                  <dd>{{ answer.text }}</dd>
                </template>
              </dl>
            </div>
            <p v-else class="muted">{{ text.noIntroduction(group.subject.displayName) }}</p>
          </template>
          <div v-for="slot in group.slots" :key="slot.slotId" class="slot">
            <!-- An anti slot asks the opposite question for its circle, and says so in words (IKI-60-R4). -->
            <span class="which">
              <CircleBadge :circle="slot.circle" :label="slot.anti ? anti.circles[slot.circle] : undefined" />
              <span v-if="slot.anti" class="anti">{{ anti.tag }}</span>
            </span>
            <label class="label" :for="`${base}-${slot.slotId}`">{{ (slot.anti ? anti.questions : text.questions)[slot.circle](group.subject.displayName) }}</label>
            <input :id="`${base}-${slot.slotId}`" v-model="drafts[slot.slotId]" class="field" type="text" autocomplete="off" :maxlength="cardTextMax"
              :placeholder="text.placeholder" @input="typed(slot.slotId)" @blur="send(slot.slotId)" />
          </div>
        </fieldset>
      </div>

      <div class="side stack">
        <ProgressList :room="room" :title="text.progressTitle" :count="text.progress" :done-word="text.isReady" />
        <div class="actions">
          <AppButton kind="primary" :aria-pressed="room.amReady" @click="emit('ready', !room.amReady)">{{ room.amReady ? text.notReady : text.ready }}</AppButton>
        </div>
        <p class="muted small">{{ text.readyNote }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
fieldset { margin: 0; min-width: 0; }
legend { font-weight: 700; font-size: var(--type-card); padding: 0 var(--space-2); }
.slot { display: grid; gap: var(--space-2); justify-items: start; }
.slot .label { margin: 0; }
.which { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
.anti { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); border: var(--border-thick) solid var(--colour-ink);
  border-radius: var(--radius-pill); padding: 0 var(--space-2); }
.introduction { border: var(--border-thin) solid var(--colour-line); border-radius: var(--radius-control); padding: var(--space-3); display: grid; gap: var(--space-2); }
.introduction h2 { font-size: var(--type-small); text-transform: uppercase; letter-spacing: var(--type-tracking); color: var(--colour-muted); margin: 0; }
.introduction dl { margin: 0; display: grid; gap: var(--space-2); }
.introduction dt { font-size: var(--type-small); color: var(--colour-muted); }
.introduction dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.side { position: sticky; top: var(--space-4); }
</style>
