import { createRouter, createWebHistory } from 'vue-router'
import PublicLanding from '../pages/PublicLanding.vue'
import FoundationPreview from '../pages/FoundationPreview.vue'
import ComingSoon from '../pages/ComingSoon.vue'
import Login from '../pages/Login.vue'
import Register from '../pages/Register.vue'

export default createRouter({
  history: createWebHistory(),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: 92, behavior: 'smooth' }
    return { top: 0, behavior: 'smooth' }
  },
  routes: [
    { path: '/', name: 'public.home', component: PublicLanding, meta: { layout: 'public' } },
    { path: '/foundation-preview', name: 'foundation.preview', component: FoundationPreview },
    { path: '/login', name: 'auth.login', component: Login, meta: { layout: 'auth', guestOnly: true } },
    { path: '/register', name: 'auth.register', component: Register, meta: { layout: 'auth', guestOnly: true } },
    { path: '/dashboard-preview', name: 'dashboard.preview', component: ComingSoon, meta: { layout: 'public' } },
    ...['webgis','dokumen','berita','pengaduan','wilayah','profil'].map((path) => ({
      path: `/${path}`, name: `public.${path}`, component: ComingSoon, meta: { layout: 'public' },
    })),
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
