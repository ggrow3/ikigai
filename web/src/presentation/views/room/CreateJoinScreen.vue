<script setup lang="ts">
import { nextTick, onMounted, ref, useId } from 'vue';
import { displayNameMax, roomCodeLength } from '@/application/queries/room';
import type { Refusal } from '@/application/stores/roomStore';
import { messages } from '../../i18n/messages.en';

// Create a room or join one (IKI-17). Opened from a shared link, it asks only for a name for that room
// (IKI-17-R3, IKI-26-R7). It only shows and asks: creating and joining are done by whoever uses it.
const props = defineProps<{
  /** The room code of a shared link. Without it both create and join are offered. */
  code?: string;
  /** Why the last try was refused. */
  error: Refusal | null;
  /** Which form the refusal belongs to. */
  errorOn?: 'create' | 'join';
}>();
const emit = defineEmits<{ create: [name: string]; join: [code: string, name: string]; howTo: [] }>();

const text = messages.play;
const ids = { hostName: useId(), code: useId(), guestName: useId() };
const hostName = ref('');
const typedCode = ref('');
const guestName = ref('');
const first = ref<HTMLInputElement | null>(null);

// The first text field has the focus when the screen opens (IKI-12-R3).
onMounted(async () => {
  await nextTick();
  first.value?.focus({ preventScroll: true });
});
</script>

<template>
  <section class="stack narrow">
    <h1 tabindex="-1">{{ code ? text.joinFor(code) : text.title }}</h1>
    <p v-if="!code">{{ text.intro }}</p>
    <!-- A plain link to the directions for a match, followed without loading the page again (IKI-61-R8). -->
    <p class="small"><a href="/how-to-play#friends" @click.prevent="emit('howTo')">{{ messages.howTo.link }}</a></p>

    <form v-if="!code" class="panel stack" @submit.prevent="emit('create', hostName)">
      <h2>{{ text.createTitle }}</h2>
      <p class="muted">{{ text.createText }}</p>
      <div>
        <label class="label" :for="ids.hostName">{{ text.name }}</label>
        <input :id="ids.hostName" ref="first" v-model="hostName" class="field" type="text" autocomplete="nickname" :maxlength="displayNameMax" />
      </div>
      <p v-if="error && props.errorOn === 'create'" class="alert" role="alert">{{ text.errors[error.errorCode] }}</p>
      <div class="actions"><button type="submit" class="go">{{ text.create }}</button></div>
    </form>

    <form class="panel stack" @submit.prevent="emit('join', code ?? typedCode, guestName)">
      <h2 v-if="!code">{{ text.joinTitle }}</h2>
      <div v-if="!code">
        <label class="label" :for="ids.code">{{ text.code }}</label>
        <input :id="ids.code" v-model="typedCode" class="field code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" :maxlength="roomCodeLength + 4" />
      </div>
      <div>
        <label class="label" :for="ids.guestName">{{ text.name }}</label>
        <input v-if="code" :id="ids.guestName" ref="first" v-model="guestName" class="field" type="text" autocomplete="nickname" :maxlength="displayNameMax" />
        <input v-else :id="ids.guestName" v-model="guestName" class="field" type="text" autocomplete="nickname" :maxlength="displayNameMax" />
      </div>
      <p v-if="error && (code || props.errorOn !== 'create')" class="alert" role="alert">{{ text.errors[error.errorCode] }}</p>
      <div class="actions"><button type="submit" class="go" :class="{ second: !code }">{{ text.join }}</button></div>
    </form>

    <p class="muted small">{{ text.privacy }}</p>
  </section>
</template>

<style scoped>
.narrow { margin: 0 auto; }
.code { text-transform: uppercase; letter-spacing: var(--type-tracking); font-weight: 700; }
.go { font: inherit; font-weight: 600; cursor: pointer; color: var(--colour-surface); background: var(--colour-ink);
  border: var(--border-thick) solid var(--colour-ink); border-radius: var(--radius-pill); padding: var(--space-2) var(--space-5); }
.go.second { color: var(--colour-ink); background: var(--colour-surface); border-color: var(--colour-line); }
.go.second:hover { border-color: var(--colour-ink); }
</style>
