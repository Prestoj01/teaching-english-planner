import { useRef, useState } from 'react'
import { Icon } from './Icon'
import { tiltHandlers } from '../useTilt'
import { FRAMEWORK_INFO, suggestFramework } from '../data/frameworks'
import { L1_OPTIONS } from '../data/l1Notes'
import {
  AGE_GROUPS,
  CEFR_LEVELS,
  FOCUS_TYPES,
  FRAMEWORKS,
  LessonRequestSchema,
  type LessonRequest,
} from '../schema'

const AGE_LABELS: Record<string, string> = { 'young-learners': 'Young learners (6–11)', teens: 'Teens (12–17)', adults: 'Adults' }

export const DEFAULT_REQUEST: LessonRequest = {
  topic: 'Travel experiences',
  targetLanguage: 'present perfect for experiences',
  level: 'A2',
  ageGroup: 'adults',
  focus: 'grammar',
  framework: 'PPP',
  durationMinutes: 60,
  classSize: 12,
  learnerL1: 'Spanish',
  notes: '',
}

type Validation = { ok: true; request: LessonRequest } | { ok: false; error: string; field?: keyof LessonRequest }

/** Checks the form before generating. A topic of only spaces counts as missing. `field` names the input to fix. */
export function validateRequest(req: LessonRequest): Validation {
  const parsed = LessonRequestSchema.safeParse({ ...req, topic: req.topic.trim() })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path[0]
    return { ok: false, error: issue?.message ?? 'Please check the form.', field: typeof field === 'string' && field in req ? (field as keyof LessonRequest) : undefined }
  }
  return { ok: true, request: parsed.data }
}

const ERROR_ID = 'lesson-form-error'

interface Props {
  initial: LessonRequest
  aiAvailable: boolean
  busy: boolean
  onGenerate: (req: LessonRequest, mode: 'template' | 'ai') => void
}

export function LessonForm({ initial, aiAvailable, busy, onGenerate }: Props) {
  const [req, setReq] = useState<LessonRequest>(initial)
  const [error, setError] = useState('')
  const [errorField, setErrorField] = useState<keyof LessonRequest | undefined>()
  const formRef = useRef<HTMLFormElement>(null)
  // Marks the input that failed validation and links it to the message, for screen readers.
  const invalid = (field: keyof LessonRequest) =>
    errorField === field ? { 'aria-invalid': true, 'aria-describedby': ERROR_ID } : {}
  const [frameworkTouched, setFrameworkTouched] = useState(false)

  function update<K extends keyof LessonRequest>(key: K, value: LessonRequest[K]) {
    setReq((prev) => {
      const next = { ...prev, [key]: value }
      // Keep the framework suggestion in sync until the teacher picks one themselves.
      if (!frameworkTouched && (key === 'focus' || key === 'level')) {
        next.framework = suggestFramework(next.focus, next.level)
      }
      return next
    })
  }

  function submit(mode: 'template' | 'ai') {
    const result = validateRequest(req)
    if (!result.ok) {
      setError(result.error)
      setErrorField(result.field)
      if (result.field) formRef.current?.querySelector<HTMLElement>(`[name="${result.field}"]`)?.focus()
      return
    }
    setError('')
    setErrorField(undefined)
    onGenerate(result.request, mode)
  }

  const fw = FRAMEWORK_INFO[req.framework]

  return (
    <form ref={formRef} className="card form taped reveal" aria-label="Lesson details" onSubmit={(e) => { e.preventDefault(); submit('template') }}>

      <fieldset className="group">
        <legend>What you're teaching</legend>
        <label className="span-2">
          Topic
          <input name="topic" {...invalid('topic')} value={req.topic} onChange={(e) => update('topic', e.target.value)} placeholder="e.g. Food and restaurants" />
        </label>

        <label className="span-2">
          <span className="label-text">Target language <span className="hint">grammar point, vocabulary set or function</span></span>
          <input
            value={req.targetLanguage}
            onChange={(e) => update('targetLanguage', e.target.value)}
            placeholder='e.g. "comparatives", "ordering food", "phrasal verbs with get"'
          />
        </label>

        <label>
          Main focus
          <select value={req.focus} onChange={(e) => update('focus', e.target.value as LessonRequest['focus'])}>
            {FOCUS_TYPES.map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
          </select>
        </label>

        <label>
          Framework
          <select
            value={req.framework}
            onChange={(e) => { setFrameworkTouched(true); update('framework', e.target.value as LessonRequest['framework']) }}
          >
            {FRAMEWORKS.map((f) => <option key={f} value={f}>{f} — {FRAMEWORK_INFO[f].name}</option>)}
          </select>
        </label>

        <p className="framework-help sticky-note span-2" {...tiltHandlers(5)}>
          <strong className="hand sticky-title">{fw.name}</strong> {fw.summary} <span className="best-for">Best for: {fw.bestFor}</span>
        </p>
      </fieldset>

      <fieldset className="group">
        <legend>Who's in the room</legend>
        <label>
          CEFR level
          <select value={req.level} onChange={(e) => update('level', e.target.value as LessonRequest['level'])}>
            {CEFR_LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>

        <label>
          Learners
          <select value={req.ageGroup} onChange={(e) => update('ageGroup', e.target.value as LessonRequest['ageGroup'])}>
            {AGE_GROUPS.map((a) => <option key={a} value={a}>{AGE_LABELS[a]}</option>)}
          </select>
        </label>

        <label>
          Class size
          <input name="classSize" {...invalid('classSize')} type="number" min={1} max={60} value={req.classSize} onChange={(e) => update('classSize', Number(e.target.value))} />
        </label>

        <label>
          <span className="label-text">First language <span className="hint">for L1 tips</span></span>
          <input list="l1-options" value={req.learnerL1} onChange={(e) => update('learnerL1', e.target.value)} placeholder="e.g. Japanese" />
          <datalist id="l1-options">
            {L1_OPTIONS.map((l) => <option key={l} value={l} />)}
          </datalist>
        </label>
      </fieldset>

      <fieldset className="group">
        <legend>Shape of the lesson</legend>
        <label>
          Length (minutes)
          <input name="durationMinutes" {...invalid('durationMinutes')} type="number" min={15} max={180} step={5} value={req.durationMinutes} onChange={(e) => update('durationMinutes', Number(e.target.value))} />
        </label>

        <label className="span-3">
          <span className="label-text">Notes <span className="hint">optional: constraints, materials, goals</span></span>
          <textarea rows={2} value={req.notes} onChange={(e) => update('notes', e.target.value)} placeholder="e.g. Online class on Zoom, no printing. Students are preparing for job interviews." />
        </label>
      </fieldset>

      {error && <p id={ERROR_ID} className="error" role="alert">{error}</p>}

      <div className="actions cta-row">
        <button type="submit" className="cta" disabled={busy}>Generate plan <Icon name="arrowRight" /></button>
        <button
          type="button"
          className="secondary"
          disabled={busy || !aiAvailable}
          aria-busy={busy}
          title={aiAvailable ? 'Uses your own Claude API key' : 'Add your API key in Settings to enable'}
          onClick={() => submit('ai')}
        >
          {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="sparkle" />} {busy ? 'Writing your plan…' : 'Generate with AI'}
        </button>
        {!aiAvailable && <span className="hint">Add an API key in Settings to use AI.</span>}
      </div>
    </form>
  )
}
