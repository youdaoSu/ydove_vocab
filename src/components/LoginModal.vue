<template>
  <!-- 遮罩 -->
  <Transition name="fade">
    <div v-if="visible" class="login-overlay" @click="close"></div>
  </Transition>

  <!-- 弹窗 -->
  <Transition name="pop">
    <div v-if="visible" class="login-modal" @keydown.stop>
      <button class="login-close" @click="close">&times;</button>

      <div class="login-header">
        <div class="login-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
        </div>
        <h2>{{ isRegister ? '注册账号' : '登录同步' }}</h2>
        <p class="login-desc">{{ isRegister ? '创建账号，多端同步学习进度' : '登录后数据云端同步，手机电脑共享进度' }}</p>
      </div>

      <div class="login-form">
        <div class="login-field">
          <label>用户名</label>
          <input
            v-model="form.username"
            type="text"
            placeholder="请输入用户名"
            autocomplete="username"
            spellcheck="false"
            @keydown.enter="submit"
          />
        </div>
        <div class="login-field">
          <label>密码</label>
          <input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            autocomplete="current-password"
            @keydown.enter="submit"
          />
        </div>
        <div v-if="isRegister" class="login-field">
          <label>昵称（选填）</label>
          <input
            v-model="form.nickname"
            type="text"
            placeholder="给自己起个名字"
            @keydown.enter="submit"
          />
        </div>

        <button class="login-submit" :disabled="submitting" @click="submit">
          {{ submitting ? '处理中...' : (isRegister ? '注 册' : '登 录') }}
        </button>

        <div class="login-divider">
          <span>或</span>
        </div>

        <button class="login-github-btn" :disabled="submitting" @click="githubLogin">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
          使用 GitHub 登录
        </button>

        <div v-if="errorMsg" class="login-error">{{ errorMsg }}</div>

        <div class="login-switch">
          <span>{{ isRegister ? '已有账号？' : '没有账号？' }}</span>
          <button class="switch-btn" @click="toggleMode">
            {{ isRegister ? '去登录' : '去注册' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useAuthStore } from '../stores/authStore'
import { useWordStore } from '../stores/wordStore'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

import { computed } from 'vue'

const auth = useAuthStore()
const store = useWordStore()

const isRegister = ref(false)
const submitting = ref(false)
const errorMsg = ref('')

const form = reactive({
  username: '',
  password: '',
  nickname: '',
})

function close() {
  visible.value = false
  errorMsg.value = ''
}

function toggleMode() {
  isRegister.value = !isRegister.value
  errorMsg.value = ''
}

async function submit() {
  errorMsg.value = ''
  if (!form.username.trim()) { errorMsg.value = '请输入用户名'; return }
  if (!form.password.trim()) { errorMsg.value = '请输入密码'; return }
  if (form.password.length < 4) { errorMsg.value = '密码至少4位'; return }

  submitting.value = true
  try {
    const path = isRegister.value ? '/api/auth/register' : '/api/auth/login'
    const body = isRegister.value
      ? { username: form.username.trim(), password: form.password, nickname: form.nickname.trim() }
      : { username: form.username.trim(), password: form.password }

    // 直接用 fetch，不走 apiFetch（此时还没 token）
    const base = auth.getApiBase()
    const resp = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await resp.json()

    if (data.code !== 200) {
      errorMsg.value = data.message || '操作失败'
      return
    }

    // 登录/注册成功
    auth.setAuth(data.data)
    close()

    // 弹窗询问是否同步服务器数据
    ElMessageBox.confirm(
      isRegister.value ? '注册成功！是否从服务器同步学习记录？' : '登录成功！是否从服务器同步学习记录？',
      '同步数据',
      {
        confirmButtonText: '同步',
        cancelButtonText: '不同步',
        type: 'info',
      }
    ).then(async () => {
      try {
        await store.syncToCloud()
        ElMessage.success('同步成功')
      } catch (e) {
        ElMessage.error('同步失败: ' + (e.message || '网络错误'))
      }
    }).catch(() => {
      // 用户选择不同步，不做任何操作
    })
  } catch (e) {
    errorMsg.value = e.message || '网络错误'
  } finally {
    submitting.value = false
  }
}

async function githubLogin() {
  errorMsg.value = ''
  submitting.value = true
  try {
    await auth.githubLogin()
  } catch (e) {
    errorMsg.value = e.message || 'GitHub 登录失败'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.login-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.55);
  z-index: 500;
}

.login-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 380px;
  max-width: 90vw;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 32px 28px;
  z-index: 501;
  box-shadow: 0 20px 60px rgba(0,0,0,.4);
}

.login-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 32px; height: 32px;
  border: none; background: transparent;
  color: var(--text2); font-size: 22px;
  cursor: pointer; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.login-close:hover { background: var(--card2); color: var(--text) }

.login-header {
  text-align: center;
  margin-bottom: 24px;
}

.login-icon {
  width: 56px; height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  margin: 0 auto 14px;
}

.login-header h2 {
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 6px;
}

.login-desc {
  font-size: 13px;
  color: var(--text2);
  line-height: 1.5;
}

.login-field {
  margin-bottom: 16px;
}

.login-field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text2);
  margin-bottom: 6px;
}

.login-field input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 15px;
  outline: none;
  transition: border-color .2s;
}
.login-field input:focus { border-color: var(--blue) }
.login-field input::placeholder { color: var(--text2); opacity: .6 }

.login-submit {
  width: 100%;
  padding: 12px 0;
  border-radius: 14px;
  border: none;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity .2s, transform .15s;
  margin-top: 4px;
}
.login-submit:hover { opacity: .9 }
.login-submit:active { transform: scale(.98) }
.login-submit:disabled { opacity: .5; cursor: not-allowed }

/* 分割线 */
.login-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0;
}
.login-divider::before,
.login-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border);
}
.login-divider span {
  font-size: 12px;
  color: var(--text2);
}

/* GitHub 登录按钮 */
.login-github-btn {
  width: 100%;
  padding: 11px 0;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card2);
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all .2s;
}
.login-github-btn:hover {
  border-color: #333;
  background: #333;
  color: #fff;
}
.login-github-btn:disabled { opacity: .5; cursor: not-allowed }

.login-error {
  margin-top: 12px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(239,68,68,.12);
  color: var(--red);
  font-size: 13px;
  text-align: center;
}

.login-switch {
  margin-top: 18px;
  text-align: center;
  font-size: 13px;
  color: var(--text2);
}

.switch-btn {
  background: none;
  border: none;
  color: var(--blue);
  font-weight: 600;
  cursor: pointer;
  font-size: 13px;
  padding: 0;
}
.switch-btn:hover { text-decoration: underline }

/* 动画 */
.pop-enter-active { transition: all .3s cubic-bezier(.4,0,.2,1) }
.pop-leave-active { transition: all .2s cubic-bezier(.4,0,.2,1) }
.pop-enter-from { opacity: 0; transform: translate(-50%, -50%) scale(.9) }
.pop-leave-to { opacity: 0; transform: translate(-50%, -50%) scale(.95) }

.fade-enter-active { transition: opacity .3s ease }
.fade-leave-active { transition: opacity .2s ease }
.fade-enter-from, .fade-leave-to { opacity: 0 }
</style>
