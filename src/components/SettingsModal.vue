<template>
  <!-- 遮罩 -->
  <Transition name="fade">
    <div v-if="visible" class="settings-overlay" @click="close"></div>
  </Transition>

  <!-- 弹窗 -->
  <Transition name="pop">
    <div v-if="visible" class="settings-modal" @keydown.stop>
      <button class="settings-close" @click="close">&times;</button>

      <div class="settings-header">
        <div class="settings-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </div>
        <h2>设置</h2>
        <p class="settings-desc">配置后端服务地址，用于云端同步</p>
      </div>

      <div class="settings-form">
        <div class="settings-field">
          <label>后端 API 地址</label>
          <input
            v-model="apiUrl"
            type="text"
            placeholder="例如: http://localhost:8081"
            spellcheck="false"
            @keydown.enter="handleSave"
          />
          <p class="settings-hint">留空则默认使用 http://localhost:8081</p>
        </div>

        <div class="settings-actions">
          <button class="btn-test" :disabled="testing" @click="testConnection">
            <svg v-if="!testing" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <span v-if="testing">测试中...</span>
            <span v-else>测试连接</span>
          </button>
          <button class="btn-save" :disabled="saving" @click="handleSave">
            <span v-if="saving">保存中...</span>
            <span v-else>保 存</span>
          </button>
        </div>

        <div v-if="testResult" :class="['settings-result', testResult.success ? 'success' : 'error']">
          <svg v-if="testResult.success" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <span>{{ testResult.message }}</span>
        </div>

        <div v-if="auth.isLoggedIn" class="settings-logged-in">
          <div class="logged-info">
            <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="avatar-sm-img" alt="avatar" />
            <span v-else class="avatar-sm">{{ auth.nickname?.charAt(0)?.toUpperCase() || 'U' }}</span>
            <span class="logged-text">已登录: {{ auth.nickname }}</span>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useAuthStore } from '../stores/authStore'
import { ElMessage } from 'element-plus'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const auth = useAuthStore()

const apiUrl = ref('')
const testing = ref(false)
const saving = ref(false)
const testResult = ref(null)

// 打开时同步当前值
watch(visible, (v) => {
  if (v) {
    apiUrl.value = auth.apiBase || ''
    testResult.value = null
  }
})

function close() {
  visible.value = false
}

async function testConnection() {
  testResult.value = null
  testing.value = true

  const base = apiUrl.value.trim().replace(/\/+$/, '') || 'http://localhost:8081'

  try {
    const resp = await fetch(base + '/api/auth/login', {
      method: 'OPTIONS',
    }).catch(() => null)

    // 尝试发一个简单请求看是否能到达后端
    const checkResp = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: '__test_connection__', password: '0' }),
    }).catch(() => null)

    if (!checkResp) {
      testResult.value = { success: false, message: '无法连接到服务器，请检查地址是否正确' }
    } else {
      const data = await checkResp.json().catch(() => null)
      if (data && (data.code === 200 || data.code === 401 || data.message)) {
        // 能收到后端响应就算连接成功（401=用户不存在也说明后端通）
        testResult.value = { success: true, message: '连接成功！后端服务正常运行' }
      } else {
        testResult.value = { success: false, message: '服务器响应异常，请确认是 CET4 后端服务' }
      }
    }
  } catch (e) {
    testResult.value = { success: false, message: '连接失败: ' + (e.message || '网络错误') }
  } finally {
    testing.value = false
  }
}

async function handleSave() {
  saving.value = true
  try {
    const url = apiUrl.value.trim()
    auth.setApiBase(url)
    ElMessage.success('设置已保存')
    close()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.settings-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.55);
  z-index: 500;
}

.settings-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 400px;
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

.settings-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 32px; height: 32px;
  border: none; background: transparent;
  color: var(--text2); font-size: 22px;
  cursor: pointer; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.settings-close:hover { background: var(--card2); color: var(--text) }

.settings-header {
  text-align: center;
  margin-bottom: 28px;
}

.settings-icon {
  width: 56px; height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  margin: 0 auto 14px;
}

.settings-header h2 {
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 6px;
}

.settings-desc {
  font-size: 13px;
  color: var(--text2);
  line-height: 1.5;
}

.settings-field {
  margin-bottom: 20px;
}

.settings-field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text2);
  margin-bottom: 6px;
}

.settings-field input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
  outline: none;
  transition: border-color .2s;
  font-family: 'Courier New', monospace;
}
.settings-field input:focus { border-color: var(--blue) }
.settings-field input::placeholder { color: var(--text2); opacity: .6 }

.settings-hint {
  font-size: 11px;
  color: var(--text2);
  margin-top: 6px;
  opacity: .7;
}

.settings-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.btn-test {
  flex: 1;
  padding: 10px 0;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.btn-test:hover { background: var(--card2); border-color: var(--text2) }
.btn-test:active { transform: scale(.98) }
.btn-test:disabled { opacity: .5; cursor: not-allowed }

.btn-save {
  flex: 1;
  padding: 10px 0;
  border-radius: 12px;
  border: none;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity .2s, transform .15s;
}
.btn-save:hover { opacity: .9 }
.btn-save:active { transform: scale(.98) }
.btn-save:disabled { opacity: .5; cursor: not-allowed }

.settings-result {
  margin-top: 14px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.settings-result.success {
  background: rgba(34,197,94,.12);
  color: var(--green);
}
.settings-result.error {
  background: rgba(239,68,68,.12);
  color: var(--red);
}

.settings-logged-in {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.logged-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.avatar-sm {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}

.avatar-sm-img {
  width: 28px; height: 28px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.logged-text {
  font-size: 13px;
  color: var(--text2);
}

/* 动画 */
.pop-enter-active { transition: all .3s cubic-bezier(.4,0,.2,1) }
.pop-leave-active { transition: all .2s cubic-bezier(.4,0,.2,1) }
.pop-enter-from { opacity: 0; transform: translate(-50%, -50%) scale(.9) }
.pop-leave-to { opacity: 0; transform: translate(-50%, -50%) scale(.95) }

.fade-enter-active { transition: opacity .3s ease }
.fade-leave-active { transition: opacity .2s ease }
.fade-enter-from, .fade-leave-to { opacity: 0 }
</style>
