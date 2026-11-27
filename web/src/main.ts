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

providePorts(createPorts(window.localStorage));

const app = createApp(App);
app.use(createPinia());
app.use(createAppRouter());
useAppStore().started(compose(import.meta.env));
app.mount('#app');
