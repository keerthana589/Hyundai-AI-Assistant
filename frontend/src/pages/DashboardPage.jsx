import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Layers3,
  MessageSquareText,
  Upload,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import DocumentStatus from '../components/DocumentStatus.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { useDocuments } from '../documents/DocumentContext.jsx'

const vehicles = [
  {
    name: 'Alcazar',
    category: 'Premium SUV',
    image: 'https://www.hyundai.com/content/dam/hyundai/in/en/data/find-a-car/Alcazar/Teaser/AlcazarBanner1600X580_2.jpg',
    imageWidth: 1600,
    imageHeight: 580,
    variant: 'vehicle-blue',
  },
  {
    name: 'Creta',
    category: 'Mid-size SUV',
    image: 'https://www.hyundai.com/content/dam/hyundai/in/en/data/find-a-car/Creta/Highlights/home/cretakingknightinnerkv-pc.jpg',
    imageWidth: 1860,
    imageHeight: 540,
    variant: 'vehicle-sky',
  },
  {
    name: 'i20',
    category: 'Premium hatchback',
    image: 'https://www.hyundai.com/content/dam/hyundai/in/en/data/find-a-car/i20/i20-des-banner.jpg',
    imageWidth: 1860,
    imageHeight: 540,
    variant: 'vehicle-silver',
  },
  {
    name: 'Aura',
    category: 'Compact sedan',
    image: 'https://www.hyundai.com/content/dam/hyundai/in/en/data/find-a-car/Aura/Highlights/pc/aurainner-pc.jpg',
    imageWidth: 1860,
    imageHeight: 540,
    variant: 'vehicle-navy',
  },
]

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { documents, isLoading, error, stats, statsLoading, statsError, refresh } = useDocuments()
  const navigate = useNavigate()
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there'
  const recentDocuments = documents.slice(0, 4)
  const statsAreLoading = statsLoading || (stats === null && !statsError)

  return (
    <div className="page-stack">
      <section className="welcome-panel automotive-hero">
        <div className="welcome-copy">
          <span className="eyebrow eyebrow-blue">YOUR AUTOMOTIVE WORKSPACE · {firstName.toUpperCase()}</span>
          <h2>Welcome to Your Automotive World</h2>
          <p>Explore Hyundai vehicles, compare specifications and discover your perfect drive with AI.</p>
          <a className="button button-primary welcome-button" href="#hyundai-models">
            Explore Hyundai Models <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
        <div className="welcome-art">
          <img
            className="welcome-car-photo"
            src={vehicles[0].image}
            alt="Hyundai Alcazar driving through a sunlit landscape"
            width="1600"
            height="580"
            fetchPriority="high"
            decoding="async"
          />
          <span className="hero-glass hero-glass-one" aria-hidden="true" />
          <span className="hero-glass hero-glass-two" aria-hidden="true" />
          <a
            className="hero-photo-credit"
            href="https://www.hyundai.com/in/en/find-a-car/alcazar/highlights"
            target="_blank"
            rel="noreferrer"
          >
            Official Hyundai Alcazar photo
          </a>
        </div>
      </section>

      <section className="vehicle-marquee" aria-label="Featured Hyundai vehicles">
        <div className="vehicle-marquee-track" aria-hidden="true">
          {[0, 1].map((sequence) => (
            <div className="vehicle-marquee-sequence" key={sequence}>
              {vehicles.map((vehicle) => (
                <article className="vehicle-marquee-card" key={`${sequence}-${vehicle.name}`}>
                  <span className="vehicle-marquee-image">
                    <img
                      src={vehicle.image}
                      alt=""
                      width={vehicle.imageWidth}
                      height={vehicle.imageHeight}
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="vehicle-marquee-name">{vehicle.name}</span>
                </article>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="metric-grid" aria-label="Document library summary">
        <MetricCard
          icon={FileText}
          label="Uploaded brochures"
          value={stats?.uploaded_brochures}
          loading={statsAreLoading}
          note={statsError ? 'Unavailable' : 'In your library'}
          tone="blue"
        />
        <MetricCard
          icon={Layers3}
          label="Processed documents"
          value={stats?.processed_documents}
          loading={statsAreLoading}
          note={statsError ? 'Unavailable' : 'Text extracted'}
          tone="green"
        />
        <MetricCard
          icon={MessageSquareText}
          label="Extracted chunks"
          value={stats?.extracted_chunks}
          loading={statsAreLoading}
          note={statsError ? 'Unavailable' : 'Ready for future search'}
          tone="violet"
        />
      </section>

      {statsError && (
        <div className="inline-alert" role="alert">
          <span>Dashboard statistics unavailable: {statsError}</span>
          <button className="text-button" type="button" onClick={() => void refresh()}>Try again</button>
        </div>
      )}

      {error && (
        <div className="inline-alert" role="alert">
          <span>{error}</span>
          <button className="text-button" type="button" onClick={() => void refresh()}>Try again</button>
        </div>
      )}

      <section className="section-block hyundai-showcase" id="hyundai-models">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR GARAGE</span>
            <h2>Explore Hyundai models</h2>
            <p>Choose a model to prepare a brochure-based comparison.</p>
          </div>
          <button className="text-button" type="button" onClick={() => navigate('/comparison')}>
            Compare models <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="vehicle-grid">
          {vehicles.map((vehicle) => (
            <button
              className={`vehicle-card ${vehicle.variant}`}
              key={vehicle.name}
              type="button"
              aria-label={`View ${vehicle.name} details in vehicle comparison`}
              onClick={() => navigate('/comparison', { state: { firstVehicle: vehicle.name } })}
            >
              <span className="vehicle-card-top"><span>HYUNDAI</span><ArrowUpRight size={16} aria-hidden="true" /></span>
              <span className="vehicle-card-art" aria-hidden="true">
                <img
                  src={vehicle.image}
                  alt=""
                  width={vehicle.imageWidth}
                  height={vehicle.imageHeight}
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span className="vehicle-card-bottom">
                <span className="vehicle-card-model">
                  <strong>{vehicle.name}</strong>
                  <small>{vehicle.category}</small>
                </span>
                <span className="vehicle-card-action">View Details <ArrowRight size={14} aria-hidden="true" /></span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section-block recent-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">DOCUMENT LIBRARY</span>
            <h2>Recent brochures</h2>
          </div>
          <button className="text-button" type="button" onClick={() => navigate('/documents')}>
            View all documents <ArrowRight size={16} />
          </button>
        </div>
        {error ? (
          <div className="empty-panel compact-empty">
            <div className="empty-icon"><FileText size={20} /></div>
            <div><strong>Recent documents unavailable</strong><p>Retry the document request to refresh this section.</p></div>
            <button className="button button-secondary" type="button" onClick={() => void refresh()}>Retry</button>
          </div>
        ) : isLoading ? (
          <div className="list-loading"><span className="spinner" /> Loading your documents…</div>
        ) : recentDocuments.length ? (
          <div className="recent-list">
            {recentDocuments.map((document) => (
              <div className="recent-row" key={document.id}>
                <div className="file-icon"><FileText size={19} /></div>
                <div className="recent-copy">
                  <strong title={document.original_filename}>{document.original_filename}</strong>
                  <span>{document.vehicle_model || 'Model not identified'} · {formatDate(document.upload_date)}</span>
                </div>
                <DocumentStatus status={document.processing_status} />
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-panel compact-empty">
            <div className="empty-icon"><Upload size={20} /></div>
            <div><strong>Your brochure library starts here</strong><p>Upload a PDF to see extracted document details in your workspace.</p></div>
            <button className="button button-secondary" type="button" onClick={() => navigate('/documents')}>Upload a brochure</button>
          </div>
        )}
      </section>

      <section className="quick-action-grid">
        <QuickAction
          icon={MessageSquareText}
          title="Ask about your Hyundai"
          description="Search your uploaded brochures for vehicle details."
          action="Open assistant"
          onClick={() => navigate('/assistant')}
        />
        <QuickAction
          icon={Upload}
          title="Add a brochure"
          description="Upload a PDF and extract its selectable text."
          action="Manage documents"
          onClick={() => navigate('/documents')}
        />
      </section>
    </div>
  )
}

function MetricCard({ icon: Icon, label, value, loading, note, tone }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon metric-${tone}`}><Icon size={19} /></div>
      <div className="metric-copy">
        <span>{label}</span>
        {loading ? (
          <span className="metric-skeleton" role="status" aria-label={`Loading ${label}`} />
        ) : (
          <strong>{value ?? '—'}</strong>
        )}
        <small>{note}</small>
      </div>
    </article>
  )
}

function QuickAction({ icon: Icon, title, description, action, onClick }) {
  return (
    <button className="quick-action" type="button" onClick={onClick}>
      <span className="quick-action-icon"><Icon size={20} /></span>
      <span className="quick-action-copy"><strong>{title}</strong><small>{description}</small><span>{action} <ArrowRight size={14} /></span></span>
      <ArrowUpRight className="quick-action-arrow" size={17} />
    </button>
  )
}
