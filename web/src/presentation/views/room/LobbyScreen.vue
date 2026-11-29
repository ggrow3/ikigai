<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import type { Refusal } from '@/application/stores/roomStore';
import { introductionQuestions } from '@/application/queries/introductions';
import type { Settings } from '@/domain/match/contract';
import type { RoomView } from '@/domain/match/roomView';
import AppButton from '../../components/AppButton.vue';
import { messages } from '../../i18n/messages.en';
import IntroductionForm from './IntroductionForm.vue';

// The lobby (IKI-18): the room code and link, who is here, the settings and the Start button. The host can change
// the settings and remove players; everyone else sees the same things read-only. With Introductions on, each player
// also answers the room's questions here, and everyone sees how many each has answered (IKI-57-R4, IKI-57-R8).
const props = defineProps<{ room: RoomView; error: Refusal | null }>();
const emit = defineEmits<{ updateSettings: [settings: Settings]; removePlayer: [playerId: string]; start: []; leave: []; saveIntroduction: [questionId: string, text: string] }>();

const text = messages.room.lobby;
const ids = { writing: useId(), building: useId(), voting: useId(), share: useId(), authors: useId(), introductions: useId(), anti: useId() };
const link = computed(() => `${globalThis.location?.origin ?? ''}/room/${props.room.code}`);
const copied = ref(false);
async function copy() {
  try {
    await globalThis.navigator.clipboard.writeText(link.value);
    copied.value = true;
  } catch {
    copied.value = false; // The link is on the screen to copy by hand.
  }
}

const shares = [25, 50, 75, 100] as const;
const shareText = (percent: number) => text.shares[shares.find((s) => s >= percent) ?? 100];
// The ranges come from the room's rule values, which the server sends (IKI-50-R8).
const limits = computed(() => props.room.settingsLimits);
const sharesOffered = computed(() => shares.filter((s) => s >= limits.value.choicePercent.min && s <= limits.value.choicePercent.max));
type Timed = 'writingMinutes' | 'buildingMinutes' | 'votingSeconds';
const timed: { key: Timed; id: string }[] = [
  { key: 'writingMinutes', id: ids.writing }, { key: 'buildingMinutes', id: ids.building }, { key: 'votingSeconds', id: ids.voting }];

// A number outside its range is not sent; the field goes back to what the room has (IKI-14-R8).
function setNumber(key: Timed, event: Event) {
  const input = event.target as HTMLInputElement;
  const value = Number(input.value);
  const { min, max } = limits.value[key];
  if (Number.isInteger(value) && value >= min && value <= max) emit('updateSettings', { ...props.room.settings, [key]: value });
  else input.value = String(props.room.settings[key]);
}
</script>

<template>
  <section class="stack">
    <h1 tabindex="-1">{{ messages.room.title(room.code) }}</h1>

    <div class="panel share">
      <div>
        <p class="muted small">{{ text.code }}</p>
        <p class="code">{{ room.code }}</p>
      </div>
      <div class="grow">
        <p class="muted small">{{ text.link }}</p>
        <p class="link">{{ link }}</p>
      </div>
      <div class="actions">
        <AppButton @click="copy">{{ text.copy }}</AppButton>
        <span role="status" class="muted small">{{ copied ? text.copied : '' }}</span>
      </div>
    </div>

    <div class="columns">
      <div class="panel stack">
        <h2>{{ text.playersTitle }} <span class="muted count">{{ messages.room.players(room.players.length) }}</span></h2>
        <ul class="plain players">
          <li v-for="player in room.players" :key="player.playerId">
            <span class="who">
              <strong>{{ player.displayName }}</strong>
              <span v-if="player.playerId === room.me?.playerId" class="tag">{{ messages.room.you }}</span>
              <span v-if="player.playerId === room.host?.playerId" class="tag host">{{ messages.room.host }}</span>
            </span>
            <span v-if="room.introductionsOn" class="muted small">{{ text.answered(room.answeredBy(player.playerId), introductionQuestions) }}</span>
            <span class="muted small" :class="{ away: !player.connected }">{{ player.connected ? text.connected : text.away }}</span>
            <AppButton v-if="room.isHost && player.playerId !== room.me?.playerId" :aria-label="text.remove(player.displayName)" @click="emit('removePlayer', player.playerId)">✕</AppButton>
          </li>
        </ul>
        <p v-if="room.allocation">{{ text.variants[room.allocation.variant] }} {{ text.allocation(room.allocation.cardsEach) }}</p>
      </div>

      <div class="panel stack">
        <h2>{{ text.settingsTitle }}</h2>
        <template v-if="room.isHost">
          <div v-for="field in timed" :key="field.key">
            <label class="label" :for="field.id">{{ text[field.key] }} <span class="muted small">({{ text.range(limits[field.key].min, limits[field.key].max) }})</span></label>
            <input :id="field.id" class="field number" type="number" inputmode="numeric" :min="limits[field.key].min" :max="limits[field.key].max"
              :value="room.settings[field.key]" @change="setNumber(field.key, $event)" />
          </div>
          <div>
            <label class="label" :for="ids.share">{{ text.choicePercent }}</label>
            <select :id="ids.share" class="field" :value="shares.find((s) => s >= room.settings.choicePercent) ?? 100"
              @change="emit('updateSettings', { ...room.settings, choicePercent: Number(($event.target as HTMLSelectElement).value) })">
              <option v-for="share in sharesOffered" :key="share" :value="share">{{ text.shares[share] }}</option>
            </select>
          </div>
          <label class="check" :for="ids.authors">
            <input :id="ids.authors" type="checkbox" :checked="room.settings.showAuthors" @change="emit('updateSettings', { ...room.settings, showAuthors: ($event.target as HTMLInputElement).checked })" />
            {{ text.showAuthors }}
          </label>
          <label class="check" :for="ids.introductions">
            <input :id="ids.introductions" type="checkbox" :checked="room.introductionsOn" @change="emit('updateSettings', { ...room.settings, introductions: ($event.target as HTMLInputElement).checked })" />
            {{ text.introductions }}
          </label>
          <label class="check" :for="ids.anti">
            <input :id="ids.anti" type="checkbox" :checked="room.antiIkigaiOn" @change="emit('updateSettings', { ...room.settings, antiIkigai: ($event.target as HTMLInputElement).checked })" />
            {{ text.antiIkigai }}
          </label>
        </template>
        <template v-else>
          <p class="muted small">{{ text.settingsHost(room.host?.displayName ?? '') }}</p>
          <dl class="settings">
            <template v-for="field in timed" :key="field.key"><dt>{{ text[field.key] }}</dt><dd>{{ room.settings[field.key] }}</dd></template>
            <dt>{{ text.choicePercent }}</dt><dd>{{ shareText(room.settings.choicePercent) }}</dd>
            <dt>{{ text.showAuthors }}</dt><dd>{{ room.settings.showAuthors ? text.on : text.off }}</dd>
            <dt>{{ text.introductions }}</dt><dd>{{ room.introductionsOn ? text.on : text.off }}</dd>
            <dt>{{ text.antiIkigai }}</dt><dd>{{ room.antiIkigaiOn ? text.on : text.off }}</dd>
          </dl>
        </template>
        <!-- Anti cards tease, and everyone is told so before the match (IKI-60-R2). -->
        <p v-if="room.antiIkigaiOn" class="warning">{{ text.antiWarning }}</p>
      </div>
    </div>

    <IntroductionForm v-if="room.introductionsOn && room.introductionQuestions.length > 0" :room="room" @save="(questionId, words) => emit('saveIntroduction', questionId, words)" />

    <p v-if="error" class="alert" role="alert">{{ error.message || messages.play.errors[error.errorCode] }}</p>
    <div class="actions">
      <AppButton v-if="room.isHost" kind="primary" :disabled="!room.canStart" @click="emit('start')">{{ room.canStart ? text.start : text.needTwo }}</AppButton>
      <!-- A player who is alone can play the solo game instead (IKI-40-R5). -->
      <AppButton v-if="room.players.length === 1" to="/solo">{{ text.playSolo }}</AppButton>
      <p v-else role="status">{{ text.waiting(room.host?.displayName ?? '') }}</p>
      <AppButton @click="emit('leave')">{{ messages.room.leave }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
.share { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3) var(--space-5); }
.grow { flex: 1; min-width: 0; }
.code { font-size: var(--type-title); font-weight: 800; letter-spacing: var(--type-tracking); }
.link { overflow-wrap: anywhere; font-weight: 600; }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-column)), 1fr)); gap: var(--space-4); align-items: start; }
.count { font-size: var(--type-small); font-weight: 400; }
.players { display: grid; gap: var(--space-2); }
.players li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); border: var(--border-thin) solid var(--colour-line);
  border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); }
.who { flex: 1; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-2); overflow-wrap: anywhere; }
.tag { font-size: var(--type-small); font-weight: 700; text-transform: uppercase; letter-spacing: var(--type-tracking); color: var(--colour-muted); }
.tag.host { color: var(--colour-ink); border: var(--border-thin) solid var(--colour-ink); border-radius: var(--radius-pill); padding: 0 var(--space-2); }
.away { font-weight: 700; color: var(--colour-ink); }
.number { max-width: var(--size-tile); }
.warning { font-weight: 600; border: var(--border-thin) dashed var(--colour-ink); border-radius: var(--radius-control); padding: var(--space-2) var(--space-3); }
.check { display: flex; align-items: center; gap: var(--space-2); font-weight: 600; }
.settings { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2) var(--space-4); margin: 0; }
.settings dd { margin: 0; font-weight: 700; text-align: right; }
</style>
