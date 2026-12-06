export default function HyundaiAILogo({ className = '' }) {
  const classes = ['hyundai-ai-logo', className].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      <div className="hyundai-ai-logo-mark" aria-hidden="true">
        <div className="hyundai-ai-logo-emblem" />
      </div>
      <div className="hyundai-ai-logo-copy">
        <strong>Hyundai AI</strong>
        <small>Automotive Assistant</small>
      </div>
    </div>
  )
}
