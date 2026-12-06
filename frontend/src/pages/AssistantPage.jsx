import { Bot, FileText, MessageSquareText, Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import api, { getErrorMessage } from '../api/client.js'

const suggestedQuestions = [
  'What are the features of Hyundai Alcazar?',
  'Compare Hyundai Alcazar and Creta.',
  'What are the different Alcazar variants?',
  'Compare Hyundai i20 and Aura.',
  'Recommend a Hyundai car for my family.',
]

export default function AssistantPage() {
  const [draft, setDraft] = useState('')
  const [questionAsked, setQuestionAsked] = useState('')
  const [response, setResponse] = useState(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (!questionAsked) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'instant' : 'smooth',
      block: 'end',
    })
  }, [questionAsked, isSubmitting, response, error])

  async function handleSubmit(event) {
    event.preventDefault()
    const question = draft.trim()
    if (!question || isSubmitting) return

    setError('')
    setResponse(null)
    setQuestionAsked(question)
    setIsSubmitting(true)
    try {
      const { data } = await api.post('/api/assistant/ask', { question })
      setResponse(data)
      setDraft('')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not search your brochures.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="page-stack assistant-page">
      <div className="page-intro-row">
        <div>
          <span className="eyebrow">YOUR HYUNDAI COMPANION</span>
          <h2>Ask with confidence</h2>
          <p>Get answers grounded in the brochures you upload.</p>
        </div>
        <span className="availability-pill"><span /> Uploaded brochures</span>
      </div>

      <section className="chat-panel">
        <div className="chat-header">
          <div className="chat-avatar"><Bot size={21} /></div>
          <div><strong>Hyundai AI Assistant</strong><span>Brochure-aware vehicle guidance</span></div>
          <span className="chat-status"><span /> Evidence search</span>
        </div>

        <div className="chat-messages">
          <div className="assistant-welcome">
            <div className="assistant-welcome-icon"><Sparkles size={22} /></div>
            <span className="eyebrow">A MORE INFORMED DRIVE</span>
            <h3>Your questions deserve<br />brochure-backed answers.</h3>
            <p>Ask a question to find matching passages in the brochures you uploaded. Answers are limited to source evidence.</p>
          </div>
          <div className="suggested-questions">
            <span>TRY ASKING</span>
            <div>
              {suggestedQuestions.map((question) => (
                <button key={question} type="button" onClick={() => { setDraft(question); setError('') }}>
                  {question} <MessageSquareText size={14} />
                </button>
              ))}
            </div>
          </div>
          {questionAsked && (
            <div className="chat-conversation">
              <article className="user-message-bubble">
                <span>You</span>
                <p>{questionAsked}</p>
              </article>
              {isSubmitting ? (
                <article className="assistant-message-bubble">
                  <span>Hyundai AI</span>
                  <div className="typing-indicator" role="status" aria-label="Searching your brochures">
                    <i /><i /><i />
                  </div>
                </article>
              ) : response && (
                <article className="assistant-message-bubble">
                  <span>Hyundai AI</span>
                  <p>{response.message}</p>
                  {response.evidence.length > 0 ? response.evidence.map((item) => (
                    <div className="assistant-evidence" key={`${item.document_id}-${item.chunk_index}`}>
                      <div><FileText size={15} /><span>{item.filename}</span><span>{item.vehicle_model || 'Vehicle brochure'}</span><span>Page {item.page_number ?? '—'}</span></div>
                      <p>{item.excerpt}</p>
                    </div>
                  )) : <p className="chat-empty-hint">Upload a brochure with selectable text to make it searchable.</p>}
                </article>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {error && <div className="chat-notice" role="alert">{error}</div>}
        <form className="chat-composer" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="assistant-message">Your message</label>
          <input
            id="assistant-message"
            value={draft}
            onChange={(event) => { setDraft(event.target.value); setError('') }}
            placeholder="Ask a question about Hyundai vehicles…"
            minLength={2}
            maxLength={1000}
          />
          <button className="button button-primary send-button" type="submit" disabled={draft.trim().length < 2 || isSubmitting} aria-label="Send message">
            <span>{isSubmitting ? 'Searching…' : 'Send'}</span><Send size={16} />
          </button>
        </form>
        <div className="chat-disclaimer">Results show matching excerpts from your uploaded brochures; no vehicle facts are generated.</div>
      </section>
    </div>
  )
}
