import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import HomeView from '../views/HomeView.vue';

// Multiplayer and the gallery are loaded only when they are opened (IKI-26-R9).
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/solo', name: 'solo', component: () => import('../views/solo/SoloView.vue') },
  { path: '/solo/results', name: 'solo-results', component: () => import('../views/solo/SoloResultsView.vue') },
  { path: '/play', name: 'play', component: () => import('../views/room/PlayView.vue') },
  { path: '/room/:code', name: 'room', component: () => import('../views/room/RoomView.vue'), props: true },
  { path: '/gallery', name: 'gallery', component: () => import('../views/gallery/GalleryView.vue') },
  { path: '/gallery/style-guide', name: 'style-guide', component: () => import('../views/gallery/StyleGuideView.vue') },
  { path: '/gallery/screens/:id', name: 'gallery-screen', component: () => import('../views/gallery/GalleryScreenView.vue'), props: true },
  { path: '/:rest(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
];

export function createAppRouter() {
  return createRouter({ history: createWebHistory(), routes });
}
