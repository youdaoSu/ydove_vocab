import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useAuthStore } from './authStore.js'

const STORAGE_KEY = 'cet4_words_v3'
const PROGRESS_KEY = 'cet4_progress_v2'
const ACCENT_KEY = 'cet4_accent'
// HTML版本使用的localStorage键
const HTML_WORDS_KEY = 'cet4_words_v2'
const HTML_PROGRESS_KEY = 'cet4_progress_v2'

export const useWordStore = defineStore('words', () => {
  // State
  const words = ref(loadWords())
  const progress = ref(loadProgress())
  const currentFilter = ref('new')
  const currentIndex = ref(0)
  const accent = ref(loadAccent())
  // 同步状态：idle | syncing | synced | error
  const syncStatus = ref('idle')

  // Getters
  const stats = computed(() => {
    let mastered = 0, familiar = 0, unknown = 0, newCount = 0
    words.value.forEach(w => {
      const s = progress.value[w.word] || 'new'
      if (s === 'mastered') mastered++
      else if (s === 'familiar') familiar++
      else if (s === 'unknown') unknown++
      else newCount++
    })
    return { mastered, familiar, unknown, new: newCount, total: words.value.length }
  })

  const filteredWords = computed(() => {
    if (currentFilter.value === 'all') return words.value
    return words.value.filter(w => (progress.value[w.word] || 'new') === currentFilter.value)
  })

  const currentWord = computed(() => {
    const list = filteredWords.value
    if (list.length === 0) return null
    if (currentIndex.value >= list.length) currentIndex.value = 0
    return list[currentIndex.value]
  })

  // Actions
  function markWord(level) {
    const w = currentWord.value
    if (!w) return
    progress.value[w.word] = level
    saveProgress()
    // 实时同步到云端
    syncWordStatus(w.word, level)
    // 不自动跳转到下一个词，让用户手动切换
  }

  function setFilter(f) {
    currentFilter.value = f
    currentIndex.value = 0
  }

  function prevWord() {
    const list = filteredWords.value
    if (list.length === 0) return
    currentIndex.value = (currentIndex.value - 1 + list.length) % list.length
  }

  function nextWord() {
    const list = filteredWords.value
    if (list.length === 0) return
    currentIndex.value = (currentIndex.value + 1) % list.length
  }

  function importWords(newWords) {
    let count = 0
    const wordMap = new Map(words.value.map(w => [w.word.toLowerCase(), w]))
    for (const nw of newWords) {
      const key = nw.word.toLowerCase()
      if (wordMap.has(key)) {
        if (nw.meaning) wordMap.get(key).meaning = nw.meaning
        if (nw.etymology) wordMap.get(key).etymology = nw.etymology
        if (nw.detail) wordMap.get(key).detail = nw.detail
      } else {
        wordMap.set(key, { word: nw.word, meaning: nw.meaning || '', etymology: nw.etymology || '', detail: nw.detail || '' })
      }
      count++
    }
    words.value = Array.from(wordMap.values())
    saveWords()
    currentIndex.value = 0
    // 异步同步到云端
    importWordsToCloud(newWords)
    return count
  }

  function setAccent(a) {
    accent.value = a
    localStorage.setItem(ACCENT_KEY, a)
  }

  // 导出进度为JSON（包含单词列表和进度）
  function exportData() {
    return JSON.stringify({
      version: 2,
      exportedAt: new Date().toISOString(),
      words: words.value,
      progress: progress.value,
    }, null, 2)
  }

  // 导入进度JSON，合并到当前数据
  function importData(jsonStr) {
    const data = JSON.parse(jsonStr)
    if (!data || typeof data !== 'object') throw new Error('无效的数据格式')

    let importedWords = 0
    let importedProgress = 0
    const progressMap = data.progress || {}

    // 合并单词列表
    if (Array.isArray(data.words)) {
      const wordMap = new Map(words.value.map(w => [w.word.toLowerCase(), w]))
      for (const nw of data.words) {
        if (!nw.word) continue
        const key = nw.word.toLowerCase()
        if (!wordMap.has(key)) {
          wordMap.set(key, { word: nw.word, meaning: nw.meaning || '' })
          importedWords++
        }
      }
      words.value = Array.from(wordMap.values())
      saveWords()
    }

    // 合并进度（导入的进度覆盖本地）
    for (const [word, level] of Object.entries(progressMap)) {
      if (progress.value[word] !== level) {
        progress.value[word] = level
        importedProgress++
      }
    }
    saveProgress()

    return { importedWords, importedProgress }
  }

  // 从HTML网页版同步进度
  // HTML版和Vue版在同一域名下直接打开index.html时，localStorage共享
  // 但通过Vite dev server（localhost:5173）访问时，localStorage不共享
  // 因此需要用户手动从HTML版导出JSON，再在Vue版导入
  // 不过：如果两个页面在同域下，可以直接读取到
  function syncFromHTML() {
    // 尝试读取HTML版localStorage中的数据
    // HTML版使用的键：cet4_words_v2, cet4_progress_v2
    // 注意：PROGRESS_KEY 和 HTML_PROGRESS_KEY 相同（都是 cet4_progress_v2）
    // 所以进度已经是共享的。但单词列表键不同（v3 vs v2）
    const htmlWordsStr = localStorage.getItem(HTML_WORDS_KEY)
    const htmlProgressStr = localStorage.getItem(HTML_PROGRESS_KEY)

    const result = { importedWords: 0, importedProgress: 0, hasHTMLData: false }

    if (htmlWordsStr) {
      result.hasHTMLData = true
      try {
        const htmlWords = JSON.parse(htmlWordsStr)
        if (Array.isArray(htmlWords)) {
          const wordMap = new Map(words.value.map(w => [w.word.toLowerCase(), w]))
          for (const nw of htmlWords) {
            if (!nw.word) continue
            const key = nw.word.toLowerCase()
            if (!wordMap.has(key)) {
              wordMap.set(key, { word: nw.word, meaning: nw.meaning || '' })
              result.importedWords++
            }
          }
          words.value = Array.from(wordMap.values())
          saveWords()
        }
      } catch (e) { /* ignore */ }
    }

    if (htmlProgressStr) {
      result.hasHTMLData = true
      try {
        const htmlProgress = JSON.parse(htmlProgressStr)
        for (const [word, level] of Object.entries(htmlProgress)) {
          if (progress.value[word] !== level) {
            progress.value[word] = level
            result.importedProgress++
          }
        }
        if (result.importedProgress > 0) {
          saveProgress()
        }
      } catch (e) { /* ignore */ }
    }

    return result
  }

  function resetAll() {
    progress.value = {}
    saveProgress()
    currentIndex.value = 0
  }

  // ====== 云同步功能 ======

  // 将本地进度同步到云端（登录时调用）
  async function syncToCloud() {
    const auth = useAuthStore()
    if (!auth.isLoggedIn) return

    syncStatus.value = 'syncing'
    try {
      // 1. 推送本地进度到云端，获取合并后的全量数据
      const localProgress = { ...progress.value }
      const syncData = await auth.apiFetch('/api/sync/push', {
        method: 'POST',
        body: JSON.stringify({ progress: localProgress }),
      })

      // 2. 用服务端合并后的进度更新本地
      if (syncData.progress) {
        // 合并策略：服务端进度优先级更高（已合并过了）
        for (const [word, status] of Object.entries(syncData.progress)) {
          progress.value[word] = status
        }
        saveProgress()
      }

      // 3. 合并用户自定义单词
      if (syncData.userWords && syncData.userWords.length) {
        const wordMap = new Map(words.value.map(w => [w.word.toLowerCase(), w]))
        for (const uw of syncData.userWords) {
          const key = uw.word.toLowerCase()
          if (!wordMap.has(key)) {
            wordMap.set(key, {
              word: uw.word,
              meaning: uw.meaning || '',
              etymology: uw.etymology || '',
              detail: uw.detail || '',
            })
          }
        }
        words.value = Array.from(wordMap.values())
        saveWords()
      }

      syncStatus.value = 'synced'
      setTimeout(() => {
        if (syncStatus.value === 'synced') syncStatus.value = 'idle'
      }, 3000)

      return syncData
    } catch (e) {
      console.error('同步到云端失败:', e)
      syncStatus.value = 'error'
      throw e
    }
  }

  // 从云端拉取数据（换设备登录时调用）
  async function pullFromCloud() {
    const auth = useAuthStore()
    if (!auth.isLoggedIn) return

    syncStatus.value = 'syncing'
    try {
      const syncData = await auth.apiFetch('/api/sync/pull')

      // 合并服务端进度到本地（服务端优先）
      if (syncData.progress) {
        for (const [word, status] of Object.entries(syncData.progress)) {
          // 只在本地没有或本地状态更低时更新
          const localStatus = progress.value[word]
          if (!localStatus || localStatus === 'new') {
            progress.value[word] = status
          } else {
            // 本地有更高优先级的状态则保留
            const rank = { mastered: 3, familiar: 2, unknown: 1, new: 0 }
            if ((rank[status] || 0) > (rank[localStatus] || 0)) {
              progress.value[word] = status
            }
          }
        }
        saveProgress()
      }

      // 合并用户自定义单词
      if (syncData.userWords && syncData.userWords.length) {
        const wordMap = new Map(words.value.map(w => [w.word.toLowerCase(), w]))
        for (const uw of syncData.userWords) {
          const key = uw.word.toLowerCase()
          if (!wordMap.has(key)) {
            wordMap.set(key, {
              word: uw.word,
              meaning: uw.meaning || '',
              etymology: uw.etymology || '',
              detail: uw.detail || '',
            })
          }
        }
        words.value = Array.from(wordMap.values())
        saveWords()
      }

      syncStatus.value = 'synced'
      setTimeout(() => {
        if (syncStatus.value === 'synced') syncStatus.value = 'idle'
      }, 3000)

      return syncData
    } catch (e) {
      console.error('从云端拉取失败:', e)
      syncStatus.value = 'error'
      throw e
    }
  }

  // 实时同步单个单词状态到云端
  let syncStatusTimer = null
  const pendingSyncStatus = ref({})

  function syncWordStatus(word, status) {
    const auth = useAuthStore()
    if (!auth.isLoggedIn) return

    // 防抖：积累后批量发送
    pendingSyncStatus.value[word] = status

    clearTimeout(syncStatusTimer)
    syncStatus.value = 'syncing'
    syncStatusTimer = setTimeout(async () => {
      const batch = { ...pendingSyncStatus.value }
      pendingSyncStatus.value = {}

      try {
        // 批量推送
        await auth.apiFetch('/api/sync/push', {
          method: 'POST',
          body: JSON.stringify({ progress: batch }),
        })
        syncStatus.value = 'synced'
        // 3秒后回到 idle
        setTimeout(() => {
          if (syncStatus.value === 'synced') syncStatus.value = 'idle'
        }, 3000)
      } catch (e) {
        console.error('同步单词状态失败:', e)
        // 失败了放回队列
        Object.assign(pendingSyncStatus.value, batch)
        syncStatus.value = 'error'
        // 派发全局事件，让 App.vue 显示提示
        window.dispatchEvent(new CustomEvent('sync-error', { detail: e.message }))
      }
    }, 2000)
  }

  // 导入单词时同步到云端
  async function importWordsToCloud(newWords) {
    const auth = useAuthStore()
    if (!auth.isLoggedIn) return

    try {
      await auth.apiFetch('/api/sync/import', {
        method: 'POST',
        body: JSON.stringify({
          words: newWords.map(w => ({
            word: w.word,
            meaning: w.meaning || '',
            etymology: w.etymology || '',
            detail: w.detail || '',
          })),
        }),
      })
    } catch (e) {
      console.error('导入单词到云端失败:', e)
    }
  }

  function saveWords() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(words.value))
  }

  function saveProgress() {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress.value))
  }

  function loadWords() {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
    // 首次使用，默认为空列表，用户需要自行导入词库
    return []
  }

  function loadProgress() {
    const saved = localStorage.getItem(PROGRESS_KEY)
    return saved ? JSON.parse(saved) : {}
  }

  function loadAccent() {
    return localStorage.getItem(ACCENT_KEY) || 'american'
  }

  // 判断是否有未同步的变更（pendingSyncStatus 非空 或 同步状态为 error/syncing）
  function hasUnsyncedChanges() {
    return Object.keys(pendingSyncStatus.value).length > 0 || syncStatus.value === 'error' || syncStatus.value === 'syncing'
  }

  return {
    words, progress, currentFilter, currentIndex, accent, syncStatus,
    stats, filteredWords, currentWord,
    markWord, setFilter, prevWord, nextWord, importWords, resetAll,
    exportData, importData, syncFromHTML, setAccent,
    syncToCloud, pullFromCloud, syncWordStatus, importWordsToCloud,
    hasUnsyncedChanges,
  }
})
