import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { useAppStore } from './application/stores/appStore';
import { providePorts } from './application/ports';
import { compose, createPorts } from './infrastructure/compose';
import './presentation/base.css';
import { createAppRouter } from './presentation/router';
import { cssVariables } from './presentation/tokens/tokens';

// The design tokens become CSS variables on the page, so that styles can use them (IKI-53-R1).
for (const [name, value] of Object.entries(cssVariables())) document.documentElement.style.setProperty(name, value);

const settings = compose(import.meta.env);

// While developing, "?seat=b" on the address gives this tab an identity of its own, so that one browser can play
// several players against the local server. The name is kept for the tab.
let seat: string | null = null;
if (import.meta.env.DEV) {
  seat = new URLSearchParams(window.location.search).get('seat') ?? window.sessionStorage.getItem('ikigai-seat');
  if (seat) window.sessionStorage.setItem('ikigai-seat', seat);
}

providePorts(createPorts(window.localStorage, settings, seat));

const app = createApp(App);
app.use(createPinia());
app.use(createAppRouter());
useAppStore().started(settings);
app.mount('#app');
