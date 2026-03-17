<script setup>
import { ref } from 'vue'
import { login, getDemoUsers } from '../../services/authService'

const emit = defineEmits(['logged-in'])

const username = ref('')
const password = ref('')
const isSubmitting = ref(false)
const errorMessage = ref('')
const showDemoCredentials = ref(false)

const demoUsers = getDemoUsers()
const demoPassword = 'password123'

async function handleSubmit() {
  errorMessage.value = ''
  isSubmitting.value = true

  try {
    const user = await login(username.value, password.value)
    emit('logged-in', user)
  } catch (err) {
    errorMessage.value = err.message || 'Unable to sign in. Please try again.'
  } finally {
    isSubmitting.value = false
  }
}

function useDemoUser(u) {
  username.value = u.username
  password.value = demoPassword
}
</script>

<template>
  <div class="login-page">
    <div class="login-container">
      <section class="login-panel">
      <header class="login-header">
        <div class="logo-circle">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
            class="truck-icon"
          >
            <rect x="3" y="7" width="9" height="7" rx="1.4" />
            <path
              d="M12 9h4.2c.4 0 .8.2 1 .5l1.4 2.1c.1.2.2.4.2.7V14H12"
            />
            <circle cx="8" cy="15.8" r="1.4" />
            <circle cx="17" cy="15.8" r="1.4" />
          </svg>
        </div>
        <div class="title-block">
          <h1>FleetOps</h1>
          <p>Sign in to access your workspace</p>
        </div>
      </header>

      <form class="login-form" @submit.prevent="handleSubmit">
        <label class="field">
          <span>Username</span>
          <input
            v-model="username"
            type="text"
            autocomplete="username"
            placeholder="Enter your username"
          />
        </label>

        <label class="field">
          <span>Password</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="Enter your password"
          />
        </label>

        <p v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </p>

        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>

      <section class="demo-credentials">
        <button
          type="button"
          class="link-toggle"
          @click="showDemoCredentials = !showDemoCredentials"
        >
          {{ showDemoCredentials ? 'Hide demo users' : 'Show demo users' }}
        </button>

        <div v-if="showDemoCredentials" class="demo-panel">
          <p class="demo-note">
            Use these mock accounts to demo different roles. All share the same
            password: <strong>{{ demoPassword }}</strong>
          </p>
          <ul>
            <li v-for="user in demoUsers" :key="user.username">
              <button type="button" class="demo-user" @click="useDemoUser(user)">
                <span class="demo-role">{{ user.displayName }}</span>
                <span class="demo-username">{{ user.username }}</span>
              </button>
            </li>
          </ul>
        </div>
      </section>
      </section>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-image: linear-gradient(to bottom right, #f5f3ff, #ede9fe);
  padding: 16px;
}

.login-container {
  width: 100%;
  max-width: 448px;
}

.login-panel {
  width: 100%;
  padding: 40px 32px 32px;
  border-radius: 1rem;
  background: #ffffff;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  box-sizing: border-box;
}

.login-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 32px;
  text-align: center;
}

.logo-circle {
  width: 64px;
  height: 64px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2563eb;
  margin-bottom: 20px;
}

.truck-icon {
  width: 32px;
  height: 32px;
  fill: none;
  stroke: #ffffff;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.login-header h1 {
  margin: 0 0 8px;
  font-size: 1.875rem;
  font-weight: 700;
  color: #020617;
  letter-spacing: 0.01em;
}

.login-header p {
  margin: 0;
  font-size: 0.9rem;
  color: #4b5563;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  text-align: left;
  box-sizing: border-box;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.875rem;
}

.field span {
  color: #374151;
  font-weight: 500;
  text-align: left;
}

input {
  width: 100%;
  padding: 12px 16px;
  border-radius: 0.75rem;
  border: 1px solid #d1d5db;
  font-size: 0.9rem;
  outline: none;
  box-sizing: border-box;
  transition:
    border-color 0.12s ease-out,
    box-shadow 0.12s ease-out;
}

input:focus-visible {
  border-color: transparent;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.85);
}

.error-message {
  margin: 0;
  font-size: 0.78rem;
  color: #b91c1c;
}

.primary-button {
  margin-top: 8px;
  width: 100%;
  padding: 12px 16px;
  border-radius: 0.75rem;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  box-sizing: border-box;
  transition: background-color 0.12s ease-out;
}

.primary-button:hover:enabled {
  background: #1d4ed8;
}

.primary-button:disabled {
  opacity: 0.7;
  cursor: default;
}

.demo-credentials {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid #e5e7eb;
  text-align: center;
  width: 100%;
}

.link-toggle {
  padding: 0;
  border: none;
  background: none;
  color: #2563eb;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.12s ease-out;
}

.link-toggle:hover {
  color: #1d4ed8;
}

.demo-panel {
  margin-top: 8px;
  padding: 10px;
  border-radius: 8px;
  background: var(--color-primary-50);
  border: 1px solid rgba(129, 140, 248, 0.5);
}

.demo-note {
  margin: 0 0 6px;
  font-size: 0.75rem;
  color: var(--text-muted, #4b5563);
}

.demo-panel ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.demo-user {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  border-radius: 6px;
  border: none;
  background: #ffffff;
  font-size: 0.75rem;
  cursor: pointer;
}

.demo-user:hover {
  background: #f3f4ff;
}

.demo-role {
  font-weight: 500;
}

.demo-username {
  font-family: var(--mono);
  color: var(--text-muted, #6b7280);
}
</style>

