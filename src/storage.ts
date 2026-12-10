import { z } from 'zod'
import { LessonPlanSchema, type LessonPlan } from './schema'
import { AI_MODELS, type AiModelId } from './ai/models'

/** Everything lives in the browser's localStorage: no accounts, no server, no cost. */

const PLANS_KEY = 'esl-planner:plans:v1'
const SETTINGS_KEY = 'esl-planner:settings:v1'

export interface Settings {
  apiKey: string
  model: AiModelId
}

const DEFAULT_SETTINGS: Settings = { apiKey: '', model: 'claude-opus-5-5' }

export function loadPlans(): LessonPlan[] {
  try {
    const raw = localStorage.getItem(PLANS_KEY)
    if (!raw) return []
    const parsed = z.array(LessonPlanSchema).safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

/**
 * Returns false if the browser refused to store the plans (storage full, or blocked in
 * some private modes), so the app can warn instead of crashing or losing work silently.
 */
export function savePlans(plans: LessonPlan[]): boolean {
  try {
    localStorage.setItem(PLANS_KEY, JSON.stringify(plans))
    return true
  } catch {
    return false
  }
}

/**
 * Reads saved settings, keeping only values that are still valid. A model that has since been
 * removed from the list (or a hand-edited value) falls back to the default instead of being sent to the API.
 */
export function loadSettings(): Settings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>
    return {
      apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : DEFAULT_SETTINGS.apiKey,
      model: AI_MODELS.some((m) => m.id === saved.model) ? (saved.model as AiModelId) : DEFAULT_SETTINGS.model,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** Returns false if the browser refused to store the settings. */
export function saveSettings(s: Settings): boolean {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}

/**
 * Largest backup file we'll read. A typical plan is about 10 KB, so this fits hundreds of lessons,
 * while stopping a wrong (huge) file from freezing the tab during parsing.
 */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const IMPORT_TOO_LARGE = 'That file is too large to be a lesson backup (the limit is 5 MB).'

/** Validate an imported backup file. Returns the plans or throws a readable error. */
export function parseImport(text: string): LessonPlan[] {
  if (text.length > MAX_IMPORT_BYTES) throw new Error(IMPORT_TOO_LARGE)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  const arr = Array.isArray(json) ? json : [json]
  const parsed = z.array(LessonPlanSchema).safeParse(arr)
  if (!parsed.success) throw new Error('That file does not contain lesson plans from this app.')
  return parsed.data
}

/**
 * Splits imported plans into ones that are new to this library and ones that would replace a saved
 * lesson with the same id (for example, restoring an older backup over lessons edited since).
 */
export function splitImport(existing: LessonPlan[], imported: LessonPlan[]): { fresh: LessonPlan[]; overlapping: LessonPlan[] } {
  const ids = new Set(existing.map((p) => p.id))
  return {
    fresh: imported.filter((p) => !ids.has(p.id)),
    overlapping: imported.filter((p) => ids.has(p.id)),
  }
}

export function newId(): string {
  return crypto.randomUUID()
}
