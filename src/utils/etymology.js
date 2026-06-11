/**
 * 词源模块 v4
 * 优先使用预抓取的 Etymonline 静态数据（etymology.json）
 * summaryCN 已在构建时预翻译，直接使用
 */

import etymologyData from '../data/etymology.json'

/**
 * 将 Etymonline 英文摘要翻译为中文（运行时回退用）
 * 主要翻译已在预构建脚本中完成
 */
export function translateSummary(text) {
  if (!text) return ''
  return text
}

/**
 * 获取结构化词源数据（同步，来自预构建的 JSON）
 * @param {string} word
 * @returns {{branches: Array<{lang: string, langCN: string, form: string}>, summary: string, summaryCN: string, morphology: Array<{form: string, type: string, meaning: string, cnMeaning: string}> | null} | null}
 */
export function getEtymology(word) {
  if (!word) return null
  const key = word.toLowerCase()
  const data = etymologyData[key]
  if (!data) return null
  return {
    branches: data.branches || [],
    summary: data.summary || '',
    summaryCN: data.summaryCN || data.summary || '',
    morphology: data.morphology || null
  }
}

/**
 * 同步获取词源（与 getEtymology 相同，保持兼容）
 */
export function getCachedEtymology(word) {
  return getEtymology(word)
}

/**
 * 预加载（不再需要，保留接口兼容）
 */
export function preloadEtymology(word) {
  // No-op: data is already loaded from static JSON
}
