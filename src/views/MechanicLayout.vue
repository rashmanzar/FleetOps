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
    if (user && user.role !== 'mechanic') {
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
  <div class="mechanic-layout">
    <AppHeader @logout="handleLogout" />
    <main class="mechanic-main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.mechanic-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}
.mechanic-main {
  flex: 1;
  padding: 20px 24px;
}
</style>
