import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import revealAll from './directives/revealAll'
import './assets/styles/main.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.directive('reveal-all', revealAll)
app.mount('#app')
