<script setup lang="ts">
import type { RoomView } from '@/domain/match/roomView';
import { messages } from '../../i18n/messages.en';

// How far each player is in the phase: a count and whether they are done, never what they wrote or chose
// (IKI-19-R6, IKI-20-R7).
defineProps<{
  room: RoomView;
  title: string;
  /** Says a count in words, for example "3 of 12 written". */
  count: (done: number, total: number) => string;
  /** The word shown beside a player who is ready or done. */
  doneWord: string;
}>();
</script>

<template>
  <div class="panel">
    <h2>{{ title }}</h2>
    <ul class="plain list">
      <li v-for="player in room.players" :key="player.playerId">
        <strong>{{ player.displayName }}</strong>
        <span v-if="player.playerId === room.me?.playerId" class="muted small">{{ messages.room.you }}</span>
        <span class="amount">{{ count(room.progressOf(player.playerId)?.done ?? 0, room.progressOf(player.playerId)?.total ?? 0) }}</span>
        <span class="state">{{ room.progressOf(player.playerId)?.ready ? `✓ ${doneWord}` : '' }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.list { display: grid; gap: var(--space-1); margin-top: var(--space-3); }
li { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1) var(--space-3); }
.amount { margin-left: auto; font-variant-numeric: tabular-nums; }
.state { min-width: var(--size-swatch); font-weight: 700; }
</style>
