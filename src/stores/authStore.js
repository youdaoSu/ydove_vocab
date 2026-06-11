import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const AUTH_KEY = 'cet4_auth'
const API_BASE_KEY = 'cet4_api_base'

export const useAuthStore = defineStore('auth', () => {
  const token = ref('')
  const userId = ref(null)
  const username = ref('')
  const nickname = ref('')
  const avatarUrl = ref('')
  const isGithub = ref(false)

  // 后端 API 地址：用户可配置，存在 localStorage
  const apiBase = ref(loadApiBase())

  // GitHub OAuth Client ID（从后端自动获取）
  const githubClientId = ref('')

  const isLoggedIn = computed(() => !!token.value)

  function loadApiBase() {
    return localStorage.getItem(API_BASE_KEY) || ''
  }

  function setApiBase(url) {
    // 去掉末尾斜杠
    const cleaned = (url || '').replace(/\/+$/, '')
    apiBase.value = cleaned
    if (cleaned) {
      localStorage.setItem(API_BASE_KEY, cleaned)
    } else {
      localStorage.removeItem(API_BASE_KEY)
    }
  }

  function getApiBase() {
    // 如果用户配置了外部地址，检查是否与当前页面同源
    if (apiBase.value) {
      try {
        const configUrl = new URL(apiBase.value)
        const currentOrigin = window.location.origin
        // 配置的地址和当前页面同源 → 用相对路径即可，清掉冗余配置
        if (configUrl.origin === currentOrigin) {
          setApiBase('')
          return ''
        }
        // 跨源 → 使用用户配置的地址
        return apiBase.value
      } catch {
        // URL 解析失败，忽略
        setApiBase('')
      }
    }
    // 前端嵌在后端里（如 localhost:8081 或公网地址）→ 同源，用相对路径
    if (window.location.port === '8081' || window.location.port === '') {
      return ''
    }
    // 本地 Vite 开发服务器（5173 等）→ 默认指向后端 8081
    return 'http://localhost:8081'
  }

  // 从后端获取 GitHub Client ID
  async function fetchGithubClientId() {
    if (githubClientId.value) return githubClientId.value
    try {
      const base = getApiBase()
      const resp = await fetch(base + '/api/auth/github/client-id')
      const data = await resp.json()
      if (data.code === 200 && data.data?.clientId) {
        githubClientId.value = data.data.clientId
      }
    } catch { /* ignore */ }
    return githubClientId.value
  }

  // 从 localStorage 恢复登录状态
  function loadAuth() {
    try {
      const saved = localStorage.getItem(AUTH_KEY)
      if (saved) {
        const data = JSON.parse(saved)
        token.value = data.token || ''
        userId.value = data.userId || null
        username.value = data.username || ''
        nickname.value = data.nickname || ''
        avatarUrl.value = data.avatarUrl || ''
        isGithub.value = data.isGithub || false
      }
    } catch { /* ignore */ }
  }

  function saveAuth() {
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      token: token.value,
      userId: userId.value,
      username: username.value,
      nickname: nickname.value,
      avatarUrl: avatarUrl.value,
      isGithub: isGithub.value,
    }))
  }

  function setAuth(data) {
    token.value = data.token
    userId.value = data.userId
    username.value = data.username
    nickname.value = data.nickname || data.username
    avatarUrl.value = data.avatarUrl || ''
    isGithub.value = data.isGithub || false
    saveAuth()
  }

  function logout() {
    token.value = ''
    userId.value = null
    username.value = ''
    nickname.value = ''
    avatarUrl.value = ''
    isGithub.value = false
    localStorage.removeItem(AUTH_KEY)
  }

  // GitHub OAuth 登录
  async function githubLogin() {
    let clientId = githubClientId.value
    if (!clientId) {
      clientId = await fetchGithubClientId()
    }
    if (!clientId) {
      throw new Error('GitHub OAuth 未配置，请联系管理员')
    }
    // 当前页面地址作为回调
    const redirectUri = window.location.origin + window.location.pathname
    const state = Math.random().toString(36).substring(2, 15)
    sessionStorage.setItem('cet4_oauth_state', state)
    const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=user:email&state=${state}`
    window.location.href = githubAuthUrl
  }

  // 处理 GitHub OAuth 回调（从 URL 参数中取 code）
  async function handleGithubCallback(code) {
    const base = getApiBase()
    const resp = await fetch(base + '/api/auth/github', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    const data = await resp.json()
    if (data.code !== 200) {
      throw new Error(data.message || 'GitHub 登录失败')
    }
    setAuth(data.data)
  }

  // 带鉴权的 fetch 封装
  async function apiFetch(path, options = {}) {
    const base = getApiBase()
    const url = base + path
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }
    if (token.value) {
      headers['Authorization'] = `Bearer ${token.value}`
    }
    const resp = await fetch(url, { ...options, headers })
    const data = await resp.json()
    // 401 未授权：token 过期或无效，自动登出
    if (data.code === 401) {
      logout()
      throw new Error('登录已过期，请重新登录')
    }
    if (data.code !== 200) {
      throw new Error(data.message || '请求失败')
    }
    return data.data
  }

  // 初始化时恢复
  loadAuth()

  return {
    token, userId, username, nickname, avatarUrl, isGithub, isLoggedIn, apiBase, githubClientId,
    setAuth, logout, apiFetch, getApiBase, setApiBase,
    githubLogin, handleGithubCallback, fetchGithubClientId,
  }
})
