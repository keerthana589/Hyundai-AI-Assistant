import { useEffect } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

export default function Toast({ message, onClose }) {
  useEffect(() => {
    if (!message) return undefined
    const timer = window.setTimeout(onClose, 4500)
    return () => window.clearTimeout(timer)
  }, [message, onClose])

  if (!message) return null

  const Icon = message.type === 'success' ? CheckCircle2 : AlertCircle
  return (
    <div className={`toast toast-${message.type}`} role="status">
      <Icon size={18} aria-hidden="true" />
      <span>{message.text}</span>
      <button className="icon-button toast-close" type="button" aria-label="Dismiss notification" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  )
}
