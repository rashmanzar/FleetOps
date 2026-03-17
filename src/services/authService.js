// Mock authentication service for prototype only.
// All login logic for username/password lives here.

import users from '../mock/users.json'

export function login(username, password) {
  return new Promise((resolve, reject) => {
    const trimmedUsername = String(username || '').trim()
    const trimmedPassword = String(password || '')

    if (!trimmedUsername || !trimmedPassword) {
      reject(new Error('Please enter both username and password.'))
      return
    }

    const user = users.find((u) => u.username === trimmedUsername)

    if (!user || user.password !== trimmedPassword) {
      reject(new Error('Incorrect username or password. Please check and try again.'))
      return
    }

    resolve({
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      name: user.name,
      id: user.id,
    })
  })
}

export function getDemoUsers() {
  // Expose demo users without passwords in UI; password is same for all.
  return users.map((u) => ({
    username: u.username,
    displayName: u.displayName,
    role: u.role,
  }))
}

