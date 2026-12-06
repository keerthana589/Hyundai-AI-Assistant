import { AlertCircle, CheckCircle2, Clock3, FileQuestion } from 'lucide-react'

const statusDetails = {
  completed: { label: 'Processed', icon: CheckCircle2, className: 'status-complete' },
  no_text: { label: 'No text found', icon: FileQuestion, className: 'status-warning' },
  processing: { label: 'Processing', icon: Clock3, className: 'status-pending' },
  failed: { label: 'Needs attention', icon: AlertCircle, className: 'status-error' },
}

export default function DocumentStatus({ status }) {
  const details = statusDetails[status] || statusDetails.processing
  const Icon = details.icon

  return (
    <span className={`status-pill ${details.className}`}>
      <Icon size={14} />
      {details.label}
    </span>
  )
}
