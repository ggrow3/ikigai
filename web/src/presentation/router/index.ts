import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import HomeView from '../views/HomeView.vue';

// The gallery and the style guide belong to demo mode. The build for the public address is made with demo mode
// off, and then these routes, and the files behind them, are left out of it (IKI-51-R17).
const galleryRoutes: RouteRecordRaw[] = import.meta.env.VITE_DEMO === 'false' ? [] : [
  { path: '/gallery', name: 'gallery', component: () => import('../views/gallery/GalleryView.vue') },
  { path: '/gallery/style-guide', name: 'style-guide', component: () => import('../views/gallery/StyleGuideView.vue') },
  { path: '/gallery/screens/:id', name: 'gallery-screen', component: () => import('../views/gallery/GalleryScreenView.vue'), props: true },
];

// Multiplayer and the gallery are loaded only when they are opened (IKI-26-R9).
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/solo', name: 'solo', component: () => import('../views/solo/SoloView.vue') },
  { path: '/solo/results', name: 'solo-results', component: () => import('../views/solo/SoloResultsView.vue') },
  { path: '/play', name: 'play', component: () => import('../views/room/PlayView.vue') },
  { path: '/room/:code', name: 'room', component: () => import('../views/room/RoomView.vue'), props: true },
  { path: '/print', name: 'print', component: () => import('../views/print/PrintView.vue') },
  { path: '/how-to-play', name: 'how-to-play', component: () => import('../views/HowToPlayView.vue') },
  ...galleryRoutes,
  { path: '/:rest(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
];

export function createAppRouter() {
  return createRouter({
    history: createWebHistory(),
    routes,
    // A link to a part of a page shows that part (IKI-61-R9). Any other move leaves the scrolling as it is.
    scrollBehavior: (to) => (to.hash ? { el: to.hash } : undefined),
  });
}
