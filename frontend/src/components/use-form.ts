import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/api'
import type { Errors } from '../lib/validate'
import { useUnsaved } from './unsaved'

/** The API's names for fields that a form shows under another name. */
const SHOWN_AS: Record<string, string> = {
  organization_id: 'organization',
  new_organization_name: 'organization',
  contact_id: 'contact',
  new_contact_name: 'contact',
}

export type FormOptions<Values> = {
  initial: Values
  check: (values: Values) => Errors<Values>
  save: (values: Values) => Promise<unknown>
  onSaved: () => void
}

export type Form<Values extends object> = ReturnType<typeof useForm<Values>>

export function useForm<Values extends object>({
  initial,
  check,
  save,
  onSaved,
}: FormOptions<Values>) {
  const [started, setStarted] = useState(initial)
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Errors<Values>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // State is a render behind, so a second press in the same moment is caught here.
  const busy = useRef(false)
  const element = useRef<HTMLFormElement>(null)
  const [refusals, setRefusals] = useState(0)

  const changed = JSON.stringify(values) !== JSON.stringify(started)
  useUnsaved(changed)

  useEffect(() => {
    if (refusals) element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [refusals])

  function change(changes: Partial<Values>) {
    setValues((before) => ({ ...before, ...changes }))
    setErrors((before) => {
      const after = { ...before }
      for (const field of Object.keys(changes)) delete after[field as keyof Values]
      return after
    })
  }

  function refuse(found: Errors<Values>) {
    setErrors(found)
    setRefusals((times) => times + 1)
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    // A dialog sits inside the page that opened it, as far as React's events are concerned.
    event?.stopPropagation()
    if (busy.current) return
    setProblem(null)
    const found = check(values)
    if (Object.keys(found).length) return refuse(found)

    busy.current = true
    setSaving(true)
    try {
      await save(values)
      onSaved()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      const beside: Record<string, string> = {}
      const others: string[] = []
      for (const [name, message] of Object.entries(error.errors)) {
        const field = SHOWN_AS[name] ?? name
        if (field in values) beside[field] = message
        else others.push(message)
      }
      refuse(beside as Errors<Values>)
      if (error.status !== 422) setProblem(error.message)
      else if (others.length) setProblem(others.join('. '))
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return {
    values,
    change,
    changed,
    problem,
    saving,
    /** Starts again from these values, with nothing counted as changed. */
    reset(to: Values) {
      setStarted(to)
      setValues(to)
      setErrors({})
      setProblem(null)
    },
    field: <Name extends keyof Values>(name: Name) => ({
      value: values[name],
      error: errors[name],
      onChange: (value: Values[Name]) => change({ [name]: value } as unknown as Partial<Values>),
    }),
    formProps: {
      ref: element,
      noValidate: true,
      onSubmit: submit,
      onKeyDown(event: KeyboardEvent) {
        // Date boxes are made of small parts that don't submit a form by themselves.
        if (event.key === 'Enter' && (event.target as HTMLElement).role === 'spinbutton')
          submit(event)
      },
    },
  }
}
