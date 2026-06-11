<template>
  <div id="app" :class="{ 'sidebar-open': showSidebar }">
    <!-- 左侧单词本面板 -->
    <Transition name="slide">
      <div v-if="showSidebar" class="sidebar">
        <div class="sidebar-header">
          <h2>单词本</h2>
          <button class="sidebar-close" @click="showSidebar = false">&times;</button>
        </div>
        <div class="sidebar-search">
          <input
            v-model="searchQuery"
            placeholder="搜索单词..."
            class="search-input"
          />
        </div>
        <div class="sidebar-stats">
          <span class="s-tag green" :class="{ active: sidebarFilter === 'mastered' }" @click="toggleSidebarFilter('mastered')">掌握 {{ s.mastered }}</span>
          <span class="s-tag yellow" :class="{ active: sidebarFilter === 'familiar' }" @click="toggleSidebarFilter('familiar')">熟悉 {{ s.familiar }}</span>
          <span class="s-tag red" :class="{ active: sidebarFilter === 'unknown' }" @click="toggleSidebarFilter('unknown')">不认识 {{ s.unknown }}</span>
          <span class="s-tag gray" :class="{ active: sidebarFilter === 'new' }" @click="toggleSidebarFilter('new')">未学 {{ s.new }}</span>
        </div>
        <div class="sidebar-list">
          <div
            v-for="w in searchedWords"
            :key="w.word"
            :class="['sidebar-item', { active: store.currentWord?.word === w.word && store.currentFilter === 'all' }]"
            @click="jumpToWord(w)"
          >
            <div class="si-main">
              <span class="si-word">{{ w.word }}</span>
              <span :class="['si-tag', 'tag-' + (store.progress[w.word] || 'new')]">
                {{ tagText(store.progress[w.word] || 'new') }}
              </span>
            </div>
            <div class="si-meaning">{{ w.meaning }}</div>
          </div>
          <div v-if="searchedWords.length === 0" class="sidebar-empty">
            未找到匹配的单词
          </div>
        </div>
      </div>
    </Transition>

    <!-- 遮罩 -->
    <Transition name="fade">
      <div v-if="showSidebar" class="sidebar-overlay" @click="showSidebar = false"></div>
    </Transition>

    <!-- 主内容区 -->
    <div class="main-content">
      <header class="header">
        <h1>CET4 单词速记</h1>
        <div class="header-actions">
          <!-- 同步状态指示（仅登录后显示） -->
          <div v-if="auth.isLoggedIn" class="sync-indicator" :class="store.syncStatus" :title="syncTitle">
            <svg v-if="store.syncStatus === 'syncing'" class="spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            <svg v-else-if="store.syncStatus === 'synced'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            <svg v-else-if="store.syncStatus === 'error'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          </div>
          <!-- 用户头像/登录按钮 -->
          <button v-if="auth.isLoggedIn" class="user-avatar-btn" @click="showUserMenu = !showUserMenu" :title="auth.nickname">
            <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="avatar-img" alt="avatar" />
            <span v-else class="avatar-letter">{{ auth.nickname?.charAt(0)?.toUpperCase() || 'U' }}</span>
          </button>
          <button v-else class="login-header-btn" @click="showLogin = true" title="登录同步">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>登录</span>
          </button>
          <!-- 设置按钮 -->
          <el-button circle @click="showSettings = true" title="设置" class="settings-circle-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </el-button>
          <!-- 用户下拉菜单 -->
          <Transition name="fade">
            <div v-if="showUserMenu" class="user-menu">
              <div class="user-menu-header">
                <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="avatar-img lg" alt="avatar" />
                <span v-else class="avatar-letter lg">{{ auth.nickname?.charAt(0)?.toUpperCase() || 'U' }}</span>
                <div>
                  <div class="user-menu-name">{{ auth.nickname }}</div>
                  <div class="user-menu-id">@{{ auth.username }}</div>
                </div>
              </div>
              <div class="user-menu-divider"></div>
              <button class="user-menu-item" @click="handleSyncNow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                立即同步
              </button>
              <button class="user-menu-item" @click="showUserMenu = false; showSettings = true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                设置
              </button>
              <button class="user-menu-item danger" @click="handleLogout">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                退出登录
              </button>
            </div>
          </Transition>
          <el-button circle @click="showSidebar = true" title="单词本">
            <el-icon><Notebook /></el-icon>
          </el-button>
          <el-button circle @click="showSync = true" title="同步进度">
            <el-icon><Connection /></el-icon>
          </el-button>
          <el-button circle @click="showImport = true" title="导入单词">
            <el-icon><Plus /></el-icon>
          </el-button>
          <el-button circle @click="handleReset" title="重置进度">
            <el-icon><RefreshRight /></el-icon>
          </el-button>
        </div>
      </header>

      <StatsBar @open-sidebar="showSidebar = true" />

      <div v-if="store.words.length > 0" class="filters">
        <button
          v-for="f in filterOptions"
          :key="f.key"
          :class="['filter-btn', { active: store.currentFilter === f.key }]"
          @click="store.setFilter(f.key)"
        >
          {{ f.label }} ({{ f.count }})
        </button>
      </div>

      <div class="card-area">
        <ImportPanel v-if="store.words.length === 0" @open-import="showImport = true" @imported="onImported" />
        <WordCard v-else />
      </div>

      <SyncModal v-model="showSync" />
      <ImportModal v-model="showImport" />
      <LoginModal v-model="showLogin" />
      <SettingsModal v-model="showSettings" />
    </div>

    <!-- 右侧词典抽屉 -->
    <DictDrawer />
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { Plus, RefreshRight, Connection, Notebook } from '@element-plus/icons-vue'
import { useWordStore } from './stores/wordStore.js'
import { useAuthStore } from './stores/authStore.js'
import StatsBar from './components/StatsBar.vue'
import WordCard from './components/WordCard.vue'
import SyncModal from './components/SyncModal.vue'
import ImportModal from './components/ImportModal.vue'
import LoginModal from './components/LoginModal.vue'
import SettingsModal from './components/SettingsModal.vue'
import DictDrawer from './components/DictDrawer.vue'
import ImportPanel from './components/ImportPanel.vue'

const store = useWordStore()
const auth = useAuthStore()
const showSync = ref(false)
const showImport = ref(false)
const showLogin = ref(false)
const showSettings = ref(false)
const showSidebar = ref(false)
const showUserMenu = ref(false)
const searchQuery = ref('')
const sidebarFilter = ref('')  // '' | 'mastered' | 'familiar' | 'unknown' | 'new'

// 同步状态提示文字
const syncTitle = computed(() => {
  const map = { idle: '已就绪', syncing: '正在同步...', synced: '已同步', error: '同步失败' }
  return map[store.syncStatus] || ''
})

// 监听同步错误事件，显示toast
let syncErrorShown = false
function onSyncError(e) {
  const msg = e.detail || '同步失败'
  if (msg.includes('过期') || msg.includes('401')) {
    // 401已经被authStore自动登出了，只提示一次
    if (!syncErrorShown) {
      syncErrorShown = true
      ElMessage.error('登录已过期，请重新登录')
      showLogin.value = true
      setTimeout(() => { syncErrorShown = false }, 5000)
    }
  } else if (!syncErrorShown) {
    syncErrorShown = true
    ElMessage.warning('同步失败: ' + msg)
    setTimeout(() => { syncErrorShown = false }, 5000)
  }
}

const s = computed(() => store.stats)

const filterOptions = computed(() => [
  { key: 'new', label: '未学习', count: s.value.new },
  { key: 'mastered', label: '掌握', count: s.value.mastered },
  { key: 'familiar', label: '熟悉', count: s.value.familiar },
  { key: 'unknown', label: '不认识', count: s.value.unknown },
])

function toggleSidebarFilter(key) {
  sidebarFilter.value = sidebarFilter.value === key ? '' : key
}

const searchedWords = computed(() => {
  let list = store.words
  // 按分类过滤
  if (sidebarFilter.value) {
    list = list.filter(w => (store.progress[w.word] || 'new') === sidebarFilter.value)
  }
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(w =>
      w.word.toLowerCase().includes(q) || (w.meaning && w.meaning.includes(q))
    )
  }
  // 按状态排序：不认识 > 未学 > 熟悉 > 掌握
  const orderMap = { unknown: 0, new: 1, familiar: 2, mastered: 3 }
  return [...list].sort((a, b) => {
    const sa = orderMap[store.progress[a.word] || 'new']
    const sb = orderMap[store.progress[b.word] || 'new']
    return sa - sb || a.word.localeCompare(b.word)
  })
})

function tagText(s) {
  const map = { new: '未学', mastered: '掌握', familiar: '熟悉', unknown: '不认识' }
  return map[s] || '未学'
}

function jumpToWord(w) {
  // 切换到全部视图并定位到该单词
  store.setFilter('all')
  const idx = store.filteredWords.findIndex(fw => fw.word === w.word)
  if (idx >= 0) {
    store.currentIndex = idx
  }
  showSidebar.value = false
}

function handleReset() {
  ElMessageBox.confirm('确定要重置所有学习进度吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
  }).then(() => {
    store.resetAll()
    ElMessage.success('进度已重置')
  }).catch(() => {})
}

function onImported() {
  store.setFilter('new')
}

async function handleSyncNow() {
  showUserMenu.value = false
  try {
    await store.syncToCloud()
    ElMessage.success('同步成功')
  } catch (e) {
    ElMessage.error('同步失败: ' + (e.message || '网络错误'))
  }
}

function handleLogout() {
  showUserMenu.value = false

  // 检测是否有未同步的进度
  if (store.hasUnsyncedChanges()) {
    ElMessageBox.confirm(
      '当前进度未上传至服务器，是否保存进度？',
      '提示',
      {
        confirmButtonText: '保存并退出',
        cancelButtonText: '直接退出',
        distinguishCancelAndClose: true,
        type: 'warning',
      }
    ).then(async () => {
      // 保存进度
      try {
        await store.syncToCloud()
        ElMessage.success('进度保存成功')
      } catch (e) {
        ElMessage.error('进度保存失败: ' + (e.message || '网络错误'))
      }
      auth.logout()
      ElMessage.success('已退出登录')
    }).catch((action) => {
      // cancelButton：直接退出 | close：点X关闭
      if (action === 'cancel') {
        auth.logout()
        ElMessage.success('已退出登录')
      }
    })
  } else {
    ElMessageBox.confirm('确定退出登录吗？本地数据不受影响。', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    }).then(() => {
      auth.logout()
      ElMessage.success('已退出登录')
    }).catch(() => {})
  }
}

// 点击其他区域关闭用户菜单
function onDocClick(e) {
  if (showUserMenu.value && !e.target.closest('.user-avatar-btn') && !e.target.closest('.user-menu')) {
    showUserMenu.value = false
  }
}

// Keyboard shortcuts
function onKeydown(e) {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return
  if (e.repeat) return
  if (e.key === '1') store.markWord('unknown')
  else if (e.key === '2') store.markWord('familiar')
  else if (e.key === '3') store.markWord('mastered')
  else if (e.key === 'ArrowLeft') store.prevWord()
  else if (e.key === 'ArrowRight') store.nextWord()
  else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
    document.dispatchEvent(new CustomEvent('speak-word'))
  }
}

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('click', onDocClick)
  window.addEventListener('sync-error', onSyncError)

  // 处理 GitHub OAuth 回调
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')
  if (code && state) {
    const savedState = sessionStorage.getItem('cet4_oauth_state')
    if (savedState && savedState === state) {
      sessionStorage.removeItem('cet4_oauth_state')
      try {
        await auth.handleGithubCallback(code)
        ElMessage.success('GitHub 登录成功！')
        // 弹窗询问是否同步服务器数据
        ElMessageBox.confirm(
          '是否从服务器同步学习记录？',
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
        }).catch(() => {})
      } catch (e) {
        ElMessage.error(e.message || 'GitHub 登录失败')
      }
    }
    // 清除 URL 中的 code 和 state 参数
    const url = new URL(window.location)
    url.searchParams.delete('code')
    url.searchParams.delete('state')
    window.history.replaceState({}, '', url.toString())
  }

  // 已登录时自动从云端拉取最新数据（页面刷新场景）
  if (auth.isLoggedIn && !code) {
    store.pullFromCloud().catch(() => {})
  }

  // 浏览器关闭/刷新时检测未同步进度
  window.addEventListener('beforeunload', onBeforeUnload)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('sync-error', onSyncError)
  window.removeEventListener('beforeunload', onBeforeUnload)
})

function onBeforeUnload(e) {
  if (auth.isLoggedIn && store.hasUnsyncedChanges()) {
    e.preventDefault()
    e.returnValue = ''
  }
}
</script>

<style scoped>
#app {
  width: 100%;
  max-width: 520px;
  padding: 16px;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 左侧面板 */
.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 320px;
  max-width: 85vw;
  background: var(--card);
  border-right: 1px solid var(--border);
  z-index: 200;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sidebar-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.5);
  z-index: 199;
}
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}
.sidebar-header h2 {
  font-size: 18px;
  font-weight: 700;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.sidebar-close {
  width: 32px; height: 32px;
  border: none; background: transparent;
  color: var(--text2); font-size: 20px;
  cursor: pointer; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.sidebar-close:hover { background: var(--card2); color: var(--text) }

.sidebar-search { padding: 12px 16px 8px }
.search-input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
  outline: none;
  transition: border-color .2s;
}
.search-input:focus { border-color: var(--blue) }
.search-input::placeholder { color: var(--text2) }

.sidebar-stats {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  padding: 4px 16px 12px;
}
.s-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
  border: 1px solid transparent;
}
.s-tag:hover { opacity: .85; transform: scale(1.03) }
.s-tag.green { background: rgba(34,197,94,.15); color: var(--green) }
.s-tag.yellow { background: rgba(234,179,8,.15); color: var(--yellow) }
.s-tag.red { background: rgba(239,68,68,.15); color: var(--red) }
.s-tag.gray { background: rgba(156,163,175,.15); color: var(--text2) }
.s-tag.green.active { background: var(--green); color: #fff; border-color: var(--green) }
.s-tag.yellow.active { background: var(--yellow); color: #1a1a1a; border-color: var(--yellow) }
.s-tag.red.active { background: var(--red); color: #fff; border-color: var(--red) }
.s-tag.gray.active { background: var(--text2); color: var(--bg); border-color: var(--text2) }

.sidebar-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 16px;
}
.sidebar-item {
  padding: 10px 12px;
  border-radius: 10px;
  margin-bottom: 4px;
  cursor: pointer;
  transition: background .15s;
}
.sidebar-item:hover { background: var(--card2) }
.sidebar-item.active { background: rgba(59,130,246,.1); border: 1px solid rgba(59,130,246,.3) }
.si-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.si-word { font-weight: 600; font-size: 14px }
.si-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
}
.si-meaning {
  font-size: 12px;
  color: var(--text2);
  margin-top: 2px;
}
.tag-mastered { background: rgba(34,197,94,.15); color: var(--green) }
.tag-familiar { background: rgba(234,179,8,.15); color: var(--yellow) }
.tag-unknown { background: rgba(239,68,68,.15); color: var(--red) }
.tag-new { background: rgba(156,163,175,.15); color: var(--text2) }
.sidebar-empty {
  text-align: center;
  color: var(--text2);
  font-size: 14px;
  padding: 32px 0;
}

/* 侧边栏滑入动画 */
.slide-enter-active { transition: transform .3s cubic-bezier(.4,0,.2,1) }
.slide-leave-active { transition: transform .25s cubic-bezier(.4,0,.2,1) }
.slide-enter-from, .slide-leave-to { transform: translateX(-100%) }

/* 遮罩淡入动画 */
.fade-enter-active { transition: opacity .3s ease }
.fade-leave-active { transition: opacity .2s ease }
.fade-enter-from, .fade-leave-to { opacity: 0 }

/* 主内容 */
.main-content {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: 100%;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  margin-bottom: 8px;
}
.header h1 {
  font-size: 20px;
  font-weight: 700;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.header-actions { display: flex; gap: 8px; position: relative; align-items: center; }

/* 同步状态指示器 */
.sync-indicator {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 50%;
  transition: all .3s;
}
.sync-indicator.syncing { color: var(--blue); }
.sync-indicator.synced { color: #22c55e; }
.sync-indicator.error { color: var(--red); }
.sync-indicator.idle { color: var(--text2); opacity: .5; }
.sync-indicator .spin { animation: spin 1s linear infinite; }
@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }

.filters { display: flex; gap: 6px; margin-bottom: 16px; flex-wrap: wrap }
.filter-btn {
  padding: 6px 14px; border-radius: 20px; border: 1px solid var(--border);
  background: transparent; color: var(--text2); font-size: 13px;
  cursor: pointer; transition: all .2s;
}
.filter-btn:hover { border-color: var(--text2) }
.filter-btn.active { background: var(--blue); color: #fff; border-color: var(--blue) }

.card-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

/* 用户头像/登录按钮 */
.login-header-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px;
  border-radius: 18px;
  border: 1px solid var(--blue);
  background: transparent;
  color: var(--blue);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
}
.login-header-btn:hover {
  background: var(--blue);
  color: #fff;
}

.user-avatar-btn {
  width: 36px; height: 36px;
  border-radius: 50%;
  border: 2px solid var(--blue);
  background: linear-gradient(135deg, var(--blue), var(--purple));
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all .2s;
  position: relative;
}
.user-avatar-btn:hover {
  transform: scale(1.08);
  box-shadow: 0 0 10px rgba(59,130,246,.3);
}

.avatar-letter {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  line-height: 1;
}
.avatar-letter.lg {
  font-size: 22px;
  width: 44px; height: 44px;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  border-radius: 50%;
  flex-shrink: 0;
}

.avatar-img {
  width: 32px; height: 32px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar-img.lg {
  width: 44px; height: 44px;
}

/* 用户下拉菜单 */
.user-menu {
  position: absolute;
  top: 52px;
  right: 0;
  width: 240px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: 0 12px 36px rgba(0,0,0,.35);
  z-index: 100;
  padding: 12px;
  overflow: hidden;
}
.user-menu-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 4px;
}
.user-menu-name {
  font-size: 14px;
  font-weight: 700;
}
.user-menu-id {
  font-size: 11px;
  color: var(--text2);
}
.user-menu-divider {
  height: 1px;
  background: var(--border);
  margin: 8px 0;
}
.user-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border: none;
  background: transparent;
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  border-radius: 8px;
  transition: background .15s;
}
.user-menu-item:hover {
  background: var(--card2);
}
.user-menu-item.danger {
  color: var(--red);
}
.user-menu-item.danger:hover {
  background: rgba(239,68,68,.1);
}
</style>
