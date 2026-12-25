import { useState } from 'react'
import type { AssistantReply } from '../../shared/assistant.ts'
import { apiError } from './use-inventory.ts'

// Вопрос и ответ помощника. Хук вызывается в App, поэтому ответ не пропадает после перехода на страницу товара.
export function useAssistant() {
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<AssistantReply | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask() {
    if (busy || !question.trim()) return
    setBusy(true)
    setError('')
    setReply(null)
    try {
      const res = await fetch('/api/assistant', { method: 'POST', body: JSON.stringify({ question }) })
      if (!res.ok) throw await apiError(res)
      setReply((await res.json()) as AssistantReply)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  return { question, setQuestion, reply, error, busy, ask }
}
