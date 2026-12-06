import { Info, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'

import api, { getErrorMessage } from '../api/client.js'

const initialPreferences = {
  budget: '',
  familySize: '',
  usage: '',
  fuel: '',
  safety: 3,
  comfort: 3,
}

export default function RecommendationsPage() {
  const [preferences, setPreferences] = useState(initialPreferences)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    setPreferences((current) => ({ ...current, [name]: value }))
    setError('')
  }

  async function submitPreferences(event) {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setError('')
    setResult(null)
    try {
      const { data } = await api.post('/api/vehicles/recommendations', {
        budget: preferences.budget ? Number(preferences.budget) : null,
        family_size: preferences.familySize || null,
        usage: preferences.usage || null,
        fuel: preferences.fuel || null,
        safety: Number(preferences.safety),
        comfort: Number(preferences.comfort),
      })
      setResult(data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not search your brochures.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="page-intro-row">
        <div>
          <span className="eyebrow">MADE FOR YOUR JOURNEY</span>
          <h2>Find your fit</h2>
          <p>Tell us what matters most to you in your next vehicle.</p>
        </div>
        <span className="availability-pill"><span /> Uploaded brochures</span>
      </div>

      <div className="recommendation-layout">
        <form className="preference-card" onSubmit={submitPreferences}>
          <div className="preference-card-heading">
            <div className="preference-heading-icon"><Sparkles size={19} /></div>
            <div><h3>Your preferences</h3><p>Results use evidence found in your uploaded brochures.</p></div>
          </div>

          <div className="form-grid">
            <label className="field-label" htmlFor="budget">
              Budget range
              <span className="field-help">Approximate maximum budget</span>
              <span className="money-input"><span>₹</span><input id="budget" name="budget" type="number" min="0" placeholder="e.g. 1500000" value={preferences.budget} onChange={updateField} /></span>
            </label>
            <label className="field-label" htmlFor="family-size">
              Family size
              <span className="field-help">How many people will usually travel?</span>
              <select id="family-size" name="familySize" value={preferences.familySize} onChange={updateField}>
                <option value="">Choose family size</option>
                <option value="1-2">1–2 people</option>
                <option value="3-4">3–4 people</option>
                <option value="5-6">5–6 people</option>
                <option value="7+">7 or more</option>
              </select>
            </label>
            <label className="field-label" htmlFor="usage">
              Primary usage
              <span className="field-help">What will you mostly use the vehicle for?</span>
              <select id="usage" name="usage" value={preferences.usage} onChange={updateField}>
                <option value="">Choose primary usage</option>
                <option value="city">City driving</option>
                <option value="highway">Highway journeys</option>
                <option value="mixed">A mix of both</option>
                <option value="business">Business use</option>
              </select>
            </label>
            <label className="field-label" htmlFor="fuel">
              Fuel preference
              <span className="field-help">Choose the fuel type you prefer.</span>
              <select id="fuel" name="fuel" value={preferences.fuel} onChange={updateField}>
                <option value="">Choose fuel preference</option>
                <option value="petrol">Petrol</option>
                <option value="diesel">Diesel</option>
                <option value="cng">CNG</option>
                <option value="no-preference">No preference</option>
              </select>
            </label>
          </div>

          <div className="priority-fields">
            <PrioritySlider label="Safety priority" name="safety" value={preferences.safety} onChange={updateField} />
            <PrioritySlider label="Comfort priority" name="comfort" value={preferences.comfort} onChange={updateField} />
          </div>

          <div className="form-api-note"><Info size={16} /><span>Budget is collected but cannot be evaluated unless prices are present in indexed brochure text.</span></div>
          {error && <div className="inline-alert" role="alert">{error}</div>}
          <button className="button button-primary recommendation-submit" type="submit" disabled={isSubmitting}>
            <Sparkles size={17} /> {isSubmitting ? 'Searching brochures…' : 'Find matching models'}
          </button>
        </form>

        <aside className="recommendation-side">
          <div className="recommendation-illustration"><div><Sparkles size={27} /></div><span className="illustration-ring ring-a" /><span className="illustration-ring ring-b" /></div>
          <span className="eyebrow">A BETTER FIT STARTS WITH YOU</span>
          <h3>Thoughtful choices.<br />Personal to you.</h3>
          <p>Matches are limited to available brochure evidence; missing specifications are not inferred.</p>
          <div className="recommendation-trust"><ShieldCheck size={18} /><span>Only uploaded, text-extracted brochures are searched.</span></div>
        </aside>
      </div>
      {result && (
        <section className="recommendation-results" aria-live="polite">
          <h3>Brochure-based matches</h3>
          <p>{result.message}</p>
          {result.candidates.length ? result.candidates.map((candidate) => (
            <article className="recommendation-match" key={candidate.vehicle_model}>
              <h4>{candidate.vehicle_model}</h4>
              <p>Evidence matches: {candidate.matched_preferences.join(', ').replaceAll('_', ' ')}</p>
              {candidate.evidence.map((item) => (
                <blockquote key={`${item.document_id}-${item.chunk_index}`}>
                  <small>{item.filename} · Page {item.page_number ?? '—'}</small>
                  {item.excerpt}
                </blockquote>
              ))}
            </article>
          )) : <p>Upload brochures with selectable text for models you want evaluated.</p>}
          {result.unsupported_preferences.length > 0 && <p>Not evaluated: {result.unsupported_preferences.join(', ')}.</p>}
        </section>
      )}
    </div>
  )
}

function PrioritySlider({ label, name, value, onChange }) {
  return (
    <label className="priority-slider" htmlFor={name}>
      <span className="priority-slider-top"><strong>{label}</strong><span>{['Not important', 'Low', 'Moderate', 'High', 'Essential'][Number(value) - 1]}</span></span>
      <input id={name} name={name} type="range" min="1" max="5" value={value} onChange={onChange} />
      <span className="range-labels"><span>Low</span><span>High</span></span>
    </label>
  )
}
