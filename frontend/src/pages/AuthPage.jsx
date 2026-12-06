import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import api, { getErrorMessage } from '../api/client.js'
import { useAuth } from '../auth/AuthContext.jsx'
import HyundaiAILogo from '../components/HyundaiAILogo.jsx'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const notice = location.state?.notice

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (isRegister && form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      if (isRegister) {
        await api.post('/api/auth/register', {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        })
        navigate('/login', {
          replace: true,
          state: { notice: 'Your account is ready. Sign in to continue.' },
        })
      } else {
        await login(form.email.trim(), form.password)
        navigate('/', { replace: true })
      }
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          isRegister ? 'Could not create your account.' : 'Could not sign you in.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story-content">
          <span className="eyebrow eyebrow-light"><Sparkles size={14} /> YOUR NEXT DRIVE, BETTER INFORMED</span>
          <h1>Every detail.<br /><span>In one place.</span></h1>
          <p>Explore Hyundai brochures, compare what matters, and get ready for the road ahead.</p>
          <div className="auth-feature-row">
            <div className="auth-feature-icon"><ShieldCheck size={19} /></div>
            <div>
              <strong>Grounded in your documents</strong>
              <span>Reliable information from uploaded brochures.</span>
            </div>
          </div>
          <div className="auth-visual">
            <div className="visual-orbit orbit-one" aria-hidden="true" />
            <div className="visual-orbit orbit-two" aria-hidden="true" />
            <img
              className="visual-car"
              src="https://www.hyundai.com/content/dam/hyundai/in/en/data/find-a-car/Alcazar/Teaser/AlcazarBanner1600X580_2.jpg"
              alt="Hyundai Alcazar driving through a sunlit landscape"
              width="1600"
              height="580"
              fetchPriority="high"
              decoding="async"
            />
            <a
              className="visual-caption"
              href="https://www.hyundai.com/in/en/find-a-car/alcazar/highlights"
              target="_blank"
              rel="noreferrer"
            >
              <span /> OFFICIAL HYUNDAI ALCAZAR PHOTO
            </a>
          </div>
        </div>
        <div className="auth-footer"><span>Hyundai AI Automotive Assistant</span><span>Drive informed.</span></div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <Link className="auth-panel-brand" to="/login">
            <HyundaiAILogo />
          </Link>
          <div className="auth-heading">
            <span className="eyebrow">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</span>
            <h2>{isRegister ? 'Create your account' : 'Sign in to your account'}</h2>
            <p>{isRegister ? 'Set up your personal automotive workspace.' : 'Your Hyundai workspace is ready when you are.'}</p>
          </div>

          {notice && <div className="form-notice form-notice-success">{notice}</div>}
          {error && <div className="form-notice form-notice-error" role="alert">{error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="field-label">
                Full name
                <span className="input-wrap">
                  <UserRound size={18} />
                  <input
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={form.name}
                    onChange={updateField}
                    minLength={1}
                    maxLength={100}
                    required
                  />
                </span>
              </label>
            )}
            <label className="field-label">
              Email address
              <span className="input-wrap">
                <Mail size={18} />
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={updateField}
                  required
                />
              </span>
            </label>
            <label className="field-label">
              Password
              <span className="input-wrap">
                <LockKeyhole size={18} />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
                  value={form.password}
                  onChange={updateField}
                  minLength={isRegister ? 8 : undefined}
                  maxLength={72}
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {isRegister && (
              <label className="field-label">
                Confirm password
                <span className="input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={form.confirmPassword}
                    onChange={updateField}
                    minLength={8}
                    maxLength={72}
                    required
                  />
                </span>
              </label>
            )}

            <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? <span className="spinner spinner-light" /> : null}
              {isSubmitting ? (isRegister ? 'Creating account…' : 'Signing in…') : (isRegister ? 'Create account' : 'Sign in')}
              {!isSubmitting && <ArrowRight size={18} />}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to Hyundai AI?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          <div className="auth-security"><ShieldCheck size={15} /> Your account is protected with secure authentication.</div>
        </div>
      </section>
    </main>
  )
}
