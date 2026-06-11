/**
 * 发音模块
 * 优先：有道 dictvoice API（美式/英式真正不同发音）
 * 音标：Free Dictionary API
 * Fallback：Web Speech API
 */

// ==================== 音频缓存 ====================
const audioCache = new Map()
const CACHE_MAX = 200

// ==================== 音标缓存（sessionStorage 持久化）====================
let phoneticCache = {}
try {
  const saved = sessionStorage.getItem('cet4_phonetics')
  if (saved) phoneticCache = JSON.parse(saved)
} catch (e) { /* ignore */ }

function savePhoneticCache() {
  try {
    sessionStorage.setItem('cet4_phonetics', JSON.stringify(phoneticCache))
  } catch (e) { /* ignore */ }
}

// ==================== 有道 dictvoice URL ====================
// type=2 美式，type=1 英式
function youdaoAudioURL(word, accent) {
  const type = accent === 'british' ? 1 : 2
  return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${type}`
}

// ==================== 后端代理发音 URL（同源，无跨域问题）====================
function proxyAudioURL(word, accent) {
  const type = accent === 'british' ? 1 : 2
  // getApiBase 在此处不可用，动态拼接
  const base = getApiBaseUrl()
  return `${base}/api/tts/youdao?audio=${encodeURIComponent(word)}&type=${type}`
}

// 获取 API 基础地址（与 authStore.getApiBase 逻辑一致）
function getApiBaseUrl() {
  try {
    const stored = localStorage.getItem('cet4_api_base')
    if (stored) {
      try {
        const configUrl = new URL(stored)
        if (configUrl.origin === window.location.origin) {
          localStorage.removeItem('cet4_api_base')
          return ''
        }
        return stored.replace(/\/+$/, '')
      } catch {
        localStorage.removeItem('cet4_api_base')
      }
    }
    if (window.location.port === '8081' || window.location.port === '') {
      return ''
    }
    return 'http://localhost:8081'
  } catch {
    return ''
  }
}

// ==================== Free Dictionary API 获取音标 ====================
async function fetchPhoneticsFromAPI(word) {
  try {
    const resp = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
    if (!resp.ok) return null
    const data = await resp.json()
    if (!Array.isArray(data) || data.length === 0) return null

    const entry = data[0]
    const phonetics = entry.phonetics || []

    let usPhonetic = '', ukPhonetic = ''

    for (const p of phonetics) {
      const text = p.text || ''
      const audio = p.audio || ''

      // 识别美音音标
      if (audio && (audio.includes('-us.') || audio.includes('_us.') || audio.includes('us.mp3'))) {
        if (text) usPhonetic = text
      }
      // 识别英音音标
      if (audio && (audio.includes('-uk.') || audio.includes('_uk.') || audio.includes('uk.mp3'))) {
        if (text) ukPhonetic = text
      }

      // 通用音标
      if (text && !usPhonetic) usPhonetic = text
      if (text && !ukPhonetic) ukPhonetic = text
    }

    if (!usPhonetic && entry.phonetic) usPhonetic = entry.phonetic
    if (!ukPhonetic && entry.phonetic) ukPhonetic = entry.phonetic

    return { usPhonetic, ukPhonetic }
  } catch (e) {
    return null
  }
}

// ==================== JSONP 工具（绕过 CORS）====================
function jsonp(url, timeout = 6000) {
  return new Promise((resolve, reject) => {
    const cbName = '_ph_jsonp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    const script = document.createElement('script')
    let timer = null
    function cleanup() {
      clearTimeout(timer)
      delete window[cbName]
      script.remove()
    }
    window[cbName] = (data) => { cleanup(); resolve(data) }
    const sep = url.includes('?') ? '&' : '?'
    script.src = `${url}${sep}callback=${cbName}`
    script.onerror = () => { cleanup(); reject(new Error('jsonp error')) }
    document.head.appendChild(script)
    timer = setTimeout(() => { cleanup(); reject(new Error('jsonp timeout')) }, timeout)
  })
}

// ==================== 有道 jsonapi 获取音标（JSONP 绕过 CORS）====================
async function fetchPhoneticsFromYoudao(word) {
  try {
    const data = await jsonp(`https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}&le=en`)

    let usPhonetic = '', ukPhonetic = ''

    // 有道返回结构中 ec 字段包含基本释义
    const ec = data.ec || data.simple || {}
    let wordObj = ec.word || ec
    if (Array.isArray(wordObj)) wordObj = wordObj[0] || ec

    if (wordObj.usphone) usPhonetic = `/${wordObj.usphone}/`
    if (wordObj.ukphone) ukPhonetic = `/${wordObj.ukphone}/`
    if (wordObj.phone && !usPhonetic) usPhonetic = `/${wordObj.phone}/`
    if (wordObj.phone && !ukPhonetic) ukPhonetic = `/${wordObj.phone}/`

    return (usPhonetic || ukPhonetic) ? { usPhonetic, ukPhonetic } : null
  } catch (e) {
    return null
  }
}

// ==================== 播放 Audio 对象 ====================
function playAudio(audio) {
  return new Promise((resolve, reject) => {
    if (!audio) { reject(new Error('no audio')); return }

    let a
    if (audio instanceof Audio) {
      a = audio
      a.currentTime = 0
    } else {
      a = new Audio(audio)
    }

    a.onended = () => resolve()
    a.onerror = () => reject(new Error('audio play error'))
    a.play().catch(() => reject(new Error('play blocked')))
  })
}

// ==================== Web Speech API（最终 fallback）====================
function speakWithWebSpeech(word, accent = 'american') {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) { reject(new Error('no speech')); return }

    const u = new SpeechSynthesisUtterance(word)
    const lang = accent === 'british' ? 'en-GB' : 'en-US'
    u.lang = lang
    u.rate = 0.85

    const voices = speechSynthesis.getVoices()
    const voice = voices.find(v => v.lang === lang)
      || voices.find(v => v.lang.startsWith(lang.slice(0, 5)))
      || voices.find(v => v.lang.startsWith('en'))
    if (voice) u.voice = voice

    u.onend = () => resolve()
    u.onerror = () => reject(new Error('speech error'))
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  })
}

// ==================== 异步获取音标（先查缓存，再查 API）====================
export async function ensurePhonetics(word) {
  const key = word.toLowerCase()
  const pCache = phoneticCache[key]

  // 已有缓存直接返回
  if (pCache && pCache.fetched && (pCache.usPhonetic || pCache.ukPhonetic)) {
    return pCache
  }

  // 先尝试 Free Dictionary API
  let result = await fetchPhoneticsFromAPI(word)

  // 再尝试有道 jsonapi
  if (!result || (!result.usPhonetic && !result.ukPhonetic)) {
    const ydResult = await fetchPhoneticsFromYoudao(word)
    if (ydResult) {
      result = {
        usPhonetic: (result?.usPhonetic) || ydResult.usPhonetic || '',
        ukPhonetic: (result?.ukPhonetic) || ydResult.ukPhonetic || '',
      }
    }
  }

  // 更新缓存
  phoneticCache[key] = {
    fetched: true,
    usPhonetic: result?.usPhonetic || pCache?.usPhonetic || '',
    ukPhonetic: result?.ukPhonetic || pCache?.ukPhonetic || '',
  }
  savePhoneticCache()

  return phoneticCache[key]
}

// ==================== 主发音函数 ====================
/**
 * @param {string} word
 * @param {'american'|'british'} accent
 * @param {(playing: boolean) => void} onStateChange
 * @returns {Promise<{phonetic: string, source: string}>}
 */
export async function pronounce(word, accent = 'american', onStateChange) {
  if (!word) return { phonetic: '', source: '' }

  if (onStateChange) onStateChange(true)

  const key = word.toLowerCase()
  const audioType = accent === 'british' ? 'uk' : 'us'

  try {
    const proxyURL = proxyAudioURL(word, accent)
    const youdaoURL = youdaoAudioURL(word, accent)

    // 检查音频缓存
    const cached = audioCache.get(key)
    const cacheKey = audioType + 'Audio'

    let audio = cached?.[cacheKey]

    if (audio) {
      // 缓存命中：重置到开头并播放
      audio.currentTime = 0
      try {
        await playAudio(audio)
      } catch (e) {
        // 缓存的音频播放失败（可能被浏览器回收），重新创建
        audio = new Audio(proxyURL)
        if (cached) cached[cacheKey] = audio
        try {
          await playAudio(audio)
        } catch (e1) {
          await speakWithWebSpeech(word, accent)
        }
      }
    } else {
      // 无缓存：创建并播放，后端代理 → 有道直连 → Web Speech
      audio = new Audio(proxyURL)

      if (!cached) {
        audioCache.set(key, { [cacheKey]: audio })
      } else {
        cached[cacheKey] = audio
      }

      if (audioCache.size > CACHE_MAX) {
        const firstKey = audioCache.keys().next().value
        audioCache.delete(firstKey)
      }

      try {
        await playAudio(audio)
      } catch (e1) {
        // 后端代理失败，尝试有道直连
        try {
          const directAudio = new Audio(youdaoURL)
          if (audioCache.has(key)) audioCache.get(key)[cacheKey] = directAudio
          await playAudio(directAudio)
        } catch (e2) {
          await speakWithWebSpeech(word, accent)
        }
      }
    }

    // 异步获取音标（不阻塞播放）
    const phonetics = await ensurePhonetics(word)
    const phonetic = phonetics?.[audioType + 'Phonetic'] || phonetics?.usPhonetic || ''

    return { phonetic, source: 'youdao' }
  } catch (e) {
    try {
      await speakWithWebSpeech(word, accent)
    } catch (e2) { /* give up */ }

    const pCache = phoneticCache[key]
    const phonetic = pCache ? (pCache[audioType + 'Phonetic'] || pCache.usPhonetic || '') : ''
    return { phonetic, source: 'speech' }
  } finally {
    if (onStateChange) onStateChange(false)
  }
}

// ==================== 获取音标（不播放）====================
export function getPhonetic(word, accent = 'american') {
  const key = word.toLowerCase()
  const pCache = phoneticCache[key]
  if (!pCache) return ''
  const audioType = accent === 'british' ? 'uk' : 'us'
  return pCache[audioType + 'Phonetic'] || pCache.usPhonetic || ''
}

// ==================== 获取双语音标（不播放）====================
export function getBothPhonetics(word) {
  const key = word.toLowerCase()
  const pCache = phoneticCache[key]
  if (!pCache) return { us: '', uk: '' }
  return {
    us: pCache.usPhonetic || '',
    uk: pCache.ukPhonetic || '',
  }
}

// ==================== 预加载（后台静默下载音频 + 获取音标）===================
export function preloadPronunciation(word) {
  const key = word.toLowerCase()

  // 异步获取音标
  ensurePhonetics(word).catch(() => {})

  // 预缓存两种口音的 Audio 对象
  if (!audioCache.has(key)) {
    const usAudio = new Audio(proxyAudioURL(word, 'american'))
    const ukAudio = new Audio(proxyAudioURL(word, 'british'))
    usAudio.preload = 'auto'
    ukAudio.preload = 'auto'
    // 强制浏览器立即开始下载音频数据，切卡时就能直接播放
    usAudio.load()
    ukAudio.load()

    audioCache.set(key, { usAudio, ukAudio })
    if (audioCache.size > CACHE_MAX) {
      const firstKey = audioCache.keys().next().value
      audioCache.delete(firstKey)
    }
  } else {
    // 已有缓存但可能没 load 过，确保已加载
    const cached = audioCache.get(key)
    if (cached.usAudio && !cached.usLoaded) {
      cached.usAudio.preload = 'auto'
      cached.usAudio.load()
      cached.usLoaded = true
    }
    if (cached.ukAudio && !cached.ukLoaded) {
      cached.ukAudio.preload = 'auto'
      cached.ukAudio.load()
      cached.ukLoaded = true
    }
  }
}

// ==================== 中文发音（Web Speech API zh-CN，优化体验）====================
export function pronounceChinese(text, onStateChange) {
  if (!text) return Promise.resolve()
  if (onStateChange) onStateChange(true)

  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      if (onStateChange) onStateChange(false)
      resolve()
      return
    }

    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    u.rate = 0.9
    u.volume = 1
    u.pitch = 1

    // 等待语音列表加载完毕再选声音
    const speak = () => {
      const voices = speechSynthesis.getVoices()
      // 优先选中文女声
      const voice = voices.find(v => v.lang === 'zh-CN' && v.name.toLowerCase().includes('female'))
        || voices.find(v => v.lang === 'zh-CN')
        || voices.find(v => v.lang.startsWith('zh-CN'))
        || voices.find(v => v.lang.startsWith('zh'))
        || voices.find(v => v.lang.startsWith('cmn'))
      if (voice) u.voice = voice

      u.onend = () => { if (onStateChange) onStateChange(false); resolve() }
      u.onerror = () => { if (onStateChange) onStateChange(false); resolve() }
      speechSynthesis.cancel()
      speechSynthesis.speak(u)
    }

    const voices = speechSynthesis.getVoices()
    if (voices.length > 0) {
      speak()
    } else {
      speechSynthesis.onvoiceschanged = () => { speechSynthesis.onvoiceschanged = null; speak() }
      // 超时保底
      setTimeout(speak, 500)
    }
  })
}

// ==================== 判断是否包含中文字符 ====================
export function isChinese(text) {
  return /[\u4e00-\u9fff]/.test(text)
}

// 确保 Web Speech API 语音列表加载
if (typeof speechSynthesis !== 'undefined' && speechSynthesis.onvoiceschanged !== undefined) {
  speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices()
}
