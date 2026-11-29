<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useRoomStore } from '@/application/stores/roomStore';
import { createRoom } from '@/application/useCases/createRoom';
import { joinRoom } from '@/application/useCases/joinRoom';
import ConnectionNotice from './ConnectionNotice.vue';
import CreateJoinScreen from './CreateJoinScreen.vue';

// Create a room or join one (IKI-26-R2). Either way the player ends up at the room's own address.
const store = useRoomStore();
const router = useRouter();
const tried = ref<'create' | 'join'>('join');
store.refused(null);

async function create(name: string) {
  tried.value = 'create';
  const code = await createRoom(name);
  if (code) void router.push(`/room/${code}`);
}
async function join(typed: string, name: string) {
  tried.value = 'join';
  const code = await joinRoom(typed, name);
  if (code) void router.push(`/room/${code}`);
}
</script>

<template>
  <ConnectionNotice />
  <CreateJoinScreen :error="store.error" :error-on="tried" @create="create" @join="join" @how-to="router.push('/how-to-play#friends')" />
</template>
