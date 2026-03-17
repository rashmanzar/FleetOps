<script setup>
import { inject, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/layout/AppHeader.vue'

const router = useRouter()
const logout = inject('logout')
const currentUser = inject('currentUser')

watch(
  currentUser,
  (user) => {
    if (user && user.role !== 'parts_clerk') {
      router.replace('/')
    }
  },
  { immediate: true }
)

function handleLogout() {
  logout?.()
}
</script>

<template>
  <div class="parts-clerk-layout">
    <AppHeader @logout="handleLogout" />
    <main class="parts-clerk-main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.parts-clerk-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}
.parts-clerk-main {
  flex: 1;
  padding: 20px 24px;
}
</style>
