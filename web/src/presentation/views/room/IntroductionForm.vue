<script setup lang="ts">
import { onBeforeUnmount, reactive, useId } from 'vue';
import { introductionAnswerLimit } from '@/application/queries/introductions';
import type { RoomView } from '@/domain/match/roomView';
import { messages } from '../../i18n/messages.en';

// The introduction questions in the lobby (IKI-57-R4). What is typed is sent a second after the typing stops, or
// when the field is left (IKI-57-R5). Any question may be left empty.
const props = defineProps<{ room: RoomView }>();
const emit = defineEmits<{ save: [questionId: string, text: string] }>();

const text = messages.room.lobby;
const base = useId();
const drafts = reactive<Record<string, string>>(
  Object.fromEntries(props.room.introductionQuestions.map((question) => [question.questionId, props.room.myIntroductionAnswer(question.questionId)])));
const sent = { ...drafts };
const waiting = new Map<string, ReturnType<typeof setTimeout>>();

function send(questionId: string) {
  clearTimeout(waiting.get(questionId));
  waiting.delete(questionId);
  const now = drafts[questionId] ?? '';
  if (now === sent[questionId]) return;
  sent[questionId] = now;
  emit('save', questionId, now);
}
function typed(questionId: string) {
  clearTimeout(waiting.get(questionId));
  waiting.set(questionId, setTimeout(() => send(questionId), 1000));
}
// Nothing typed is lost when the host starts the match under the player's hands.
onBeforeUnmount(() => [...waiting.keys()].forEach(send));
</script>

<template>
  <div class="panel stack">
    <h2>{{ text.introductionsTitle }}</h2>
    <p>{{ text.introductionsNote }}</p>
    <div v-for="question in room.introductionQuestions" :key="question.questionId" class="question">
      <span class="kind">{{ text.introductionsKinds[question.kind] }}</span>
      <label class="label" :for="`${base}-${question.questionId}`">{{ question.text }}</label>
      <input :id="`${base}-${question.questionId}`" v-model="drafts[question.questionId]" class="field" type="text" autocomplete="off"
        :maxlength="introductionAnswerLimit" :placeholder="text.introductionsPlaceholder" @input="typed(question.questionId)" @blur="send(question.questionId)" />
    </div>
  </div>
</template>

<style scoped>
.question { display: grid; gap: var(--space-2); }
.question .label { margin: 0; }
.kind { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); color: var(--colour-muted); }
</style>
