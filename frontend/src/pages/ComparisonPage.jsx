import { ArrowRightLeft, CarFront, GitCompareArrows, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import api, { getErrorMessage } from '../api/client.js'

const vehicles = ['Alcazar', 'Creta', 'i20', 'Aura']

export default function ComparisonPage() {
  const location = useLocation()
  const [firstVehicle, setFirstVehicle] = useState(location.state?.firstVehicle || '')
  const [secondVehicle, setSecondVehicle] = useState('')
  const [comparison, setComparison] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (location.state?.firstVehicle) {
      setFirstVehicle(location.state.firstVehicle)
      setSecondVehicle('')
    }
  }, [location.state])

  function swapVehicles() {
    setFirstVehicle(secondVehicle)
    setSecondVehicle(firstVehicle)
    setComparison(null)
    setError('')
  }

  async function loadComparison() {
    if (!firstVehicle || !secondVehicle || isLoading) return
    setIsLoading(true)
    setError('')
    setComparison(null)
    try {
      const { data } = await api.post('/api/vehicles/compare', {
        first_model: firstVehicle,
        second_model: secondVehicle,
      })
      setComparison(data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not compare these brochures.'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="page-intro-row">
        <div>
          <span className="eyebrow">SIDE BY SIDE</span>
          <h2>Compare vehicles</h2>
          <p>Choose two models to prepare a brochure-backed comparison.</p>
        </div>
        <span className="availability-pill"><span /> Uploaded brochures</span>
      </div>

      <section className="comparison-selector-panel">
        <div className="comparison-select-card">
          <div className="comparison-select-icon"><CarFront size={20} /></div>
          <label htmlFor="vehicle-one">FIRST VEHICLE</label>
          <select id="vehicle-one" value={firstVehicle} disabled={isLoading} onChange={(event) => { setFirstVehicle(event.target.value); setComparison(null); setError('') }}>
            <option value="">Select a model</option>
            {vehicles.map((vehicle) => <option key={vehicle} value={vehicle}>{vehicle}</option>)}
          </select>
        </div>
        <button className="swap-button" type="button" onClick={swapVehicles} disabled={!firstVehicle || !secondVehicle || isLoading} aria-label="Swap vehicles">
          <ArrowRightLeft size={18} />
        </button>
        <div className="comparison-select-card">
          <div className="comparison-select-icon comparison-select-icon-alt"><CarFront size={20} /></div>
          <label htmlFor="vehicle-two">SECOND VEHICLE</label>
          <select id="vehicle-two" value={secondVehicle} disabled={isLoading} onChange={(event) => { setSecondVehicle(event.target.value); setComparison(null); setError('') }}>
            <option value="">Select a model</option>
            {vehicles.filter((vehicle) => vehicle !== firstVehicle).map((vehicle) => <option key={vehicle} value={vehicle}>{vehicle}</option>)}
          </select>
        </div>
      </section>

      <button className="button button-primary" type="button" onClick={() => void loadComparison()} disabled={!firstVehicle || !secondVehicle || isLoading}>
        {isLoading ? 'Searching brochures…' : 'Compare uploaded brochures'}
      </button>
      <div className="comparison-notice"><Info size={18} /><span>Only matching excerpts from your uploaded brochures are shown. Missing information is left blank rather than guessed.</span></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}

      <section className="comparison-results">
        <div className="comparison-results-head">
          <div><GitCompareArrows size={19} /><strong>Comparison overview</strong></div>
          <span>{firstVehicle && secondVehicle ? `${firstVehicle} vs ${secondVehicle}` : 'Select two models to begin'}</span>
        </div>
        {(comparison?.categories || []).map((category, index) => (
          <div className="comparison-category" key={category.category}>
            <div className="comparison-category-name"><span className="category-number">0{index + 1}</span><strong>{category.category}</strong></div>
            {[category.first_evidence, category.second_evidence].map((evidence, evidenceIndex) => (
              <div className="comparison-value" key={evidenceIndex}>
                {evidence ? <><span>{evidence.filename}</span><p>{evidence.excerpt}</p><small>Page {evidence.page_number ?? '—'}</small></> : <><span className="comparison-placeholder">No brochure evidence</span><p>No matching passage was found.</p></>}
              </div>
            ))}
          </div>
        ))}
        {!comparison && !isLoading && <div className="comparison-footnote">Select two models and search your uploaded brochures to compare available evidence.</div>}
      </section>
    </div>
  )
}
