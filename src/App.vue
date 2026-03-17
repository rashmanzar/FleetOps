<script setup>
import { ref, provide } from 'vue'
import { useRouter } from 'vue-router'
import LoginView from './components/auth/LoginView.vue'

const router = useRouter()
const currentUser = ref(null)

provide('currentUser', currentUser)
provide('logout', () => {
  currentUser.value = null
})

function handleLoggedIn(user) {
  currentUser.value = user
  if (user.role === 'ops_manager') {
    router.push('/ops')
  } else if (user.role === 'maintenance_team') {
    router.push('/maintenance')
  } else if (user.role === 'mechanic') {
    router.push('/mechanic')
  } else if (user.role === 'parts_clerk') {
    router.push('/parts-clerk')
  } else {
    router.push('/')
  }
}
</script>

<template>
  <LoginView v-if="!currentUser" @logged-in="handleLoggedIn" />
  <RouterView v-else />
</template>
