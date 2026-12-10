import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

export type Step = 'standard' | 'deal' | 'review' | 'ready' | null;

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('./pages/HomePage.vue'), meta: { step: null } },
  {
    path: '/standards/new',
    name: 'standard-files',
    component: () => import('./pages/StandardFilesPage.vue'),
    meta: { step: 'standard' },
  },
  {
    path: '/standards/:id/blanks',
    name: 'standard-blanks',
    component: () => import('./pages/StandardBlanksPage.vue'),
    props: true,
    meta: { step: 'standard' },
  },
  {
    path: '/standards/:id/approve',
    name: 'standard-approve',
    component: () => import('./pages/StandardApprovePage.vue'),
    props: true,
    meta: { step: 'standard' },
  },
  {
    path: '/contracts/:id/deal',
    name: 'deal',
    component: () => import('./pages/PlaceholderPage.vue'),
    props: true,
    meta: { step: 'deal' },
  },
  {
    path: '/contracts/:id/review',
    name: 'review',
    component: () => import('./pages/ReviewPage.vue'),
    props: true,
    meta: { step: 'review' },
  },
  {
    path: '/contracts/:id/ready',
    name: 'ready',
    component: () => import('./pages/PlaceholderPage.vue'),
    props: true,
    meta: { step: 'ready' },
  },
];

export const router = createRouter({ history: createWebHistory(), routes });
