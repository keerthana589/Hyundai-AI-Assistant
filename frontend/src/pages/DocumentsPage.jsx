import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  FileText,
  LoaderCircle,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import api, { getErrorMessage } from '../api/client.js'
import DocumentStatus from '../components/DocumentStatus.jsx'
import Toast from '../components/Toast.jsx'
import { useDocuments } from '../documents/DocumentContext.jsx'

const MAX_FILE_BYTES = 15 * 1024 * 1024

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function DocumentsPage() {
  const { documents, isLoading, error, refresh } = useDocuments()
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [toast, setToast] = useState(null)
  const [expandedDocument, setExpandedDocument] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsDocumentId, setDetailsDocumentId] = useState(null)
  const [deleteCandidate, setDeleteCandidate] = useState(null)
  const [deletingDocumentId, setDeletingDocumentId] = useState(null)

  useEffect(() => {
    if (!deleteCandidate) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape' && deletingDocumentId === null) {
        setDeleteCandidate(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [deleteCandidate, deletingDocumentId])

  async function uploadFile(file) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setToast({ type: 'error', text: 'Choose a PDF file to upload.' })
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setToast({ type: 'error', text: 'PDF files must not exceed 15 MB.' })
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    setIsUploading(true)
    setProgress(0)
    setToast(null)
    try {
      const { data } = await api.post('/api/documents/upload', formData, {
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded * 100) / event.total))
        },
      })
      await refresh()
      setToast({
        type: data.processing_status === 'no_text' ? 'warning' : 'success',
        text:
          data.processing_status === 'no_text'
            ? 'The PDF was saved, but no selectable text was found. Scanned PDFs need OCR.'
            : `${data.original_filename} uploaded and processed.`,
      })
    } catch (requestError) {
      setToast({ type: 'error', text: getErrorMessage(requestError, 'Could not upload this PDF.') })
    } finally {
      setIsUploading(false)
      setProgress(0)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    void uploadFile(event.dataTransfer.files?.[0])
  }

  async function toggleDetails(documentId) {
    if (expandedDocument?.id === documentId) {
      setExpandedDocument(null)
      return
    }
    setDetailsLoading(true)
    setDetailsDocumentId(documentId)
    try {
      const { data } = await api.get(`/api/documents/${documentId}`)
      setExpandedDocument(data)
    } catch (requestError) {
      setToast({ type: 'error', text: getErrorMessage(requestError, 'Could not load document details.') })
    } finally {
      setDetailsLoading(false)
      setDetailsDocumentId(null)
    }
  }

  async function deleteDocument(document) {
    setDeletingDocumentId(document.id)
    try {
      await api.delete(`/api/documents/${document.id}`)
      if (expandedDocument?.id === document.id) setExpandedDocument(null)
      await refresh()
      setDeleteCandidate(null)
      setToast({ type: 'success', text: 'Document and extracted text deleted.' })
    } catch (requestError) {
      setToast({ type: 'error', text: getErrorMessage(requestError, 'Could not delete this document.') })
    } finally {
      setDeletingDocumentId(null)
    }
  }

  return (
    <div className="page-stack">
      <div className="page-intro-row">
        <div>
          <span className="eyebrow">BROCHURE LIBRARY</span>
          <h2>Your documents</h2>
          <p>Upload Hyundai brochures to extract and organize their text.</p>
        </div>
        <div className="document-total"><FileText size={17} /><strong>{error ? '—' : documents.length}</strong><span>documents</span></div>
      </div>

      <section
        className={`upload-zone ${isDragging ? 'upload-zone-active' : ''} ${isUploading ? 'upload-zone-busy' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false)
        }}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept=".pdf,application/pdf"
          onChange={(event) => void uploadFile(event.target.files?.[0])}
        />
        <div className="upload-zone-icon"><CloudUpload size={25} /></div>
        <div className="upload-zone-copy">
          <strong>{isDragging ? 'Drop your brochure here' : 'Add a brochure to your library'}</strong>
          <span>Drag and drop a PDF here, or browse your files. Maximum file size: 15 MB.</span>
          {isUploading && (
            <div className="upload-progress">
              <div className="upload-progress-label"><span>{progress >= 100 ? 'Processing PDF…' : 'Uploading PDF…'}</span><span>{progress}%</span></div>
              <div className="progress-track"><span style={{ width: `${Math.max(progress, 4)}%` }} /></div>
            </div>
          )}
        </div>
        <button className="button button-primary browse-button" type="button" disabled={isUploading} onClick={() => inputRef.current?.click()}>
          {isUploading ? <LoaderCircle className="spin" size={17} /> : <Upload size={17} />}
          {isUploading ? 'Working…' : 'Browse files'}
        </button>
      </section>

      <div className="library-heading">
        <div><h3>Uploaded documents</h3><span>Only you can view and manage your files.</span></div>
        <button className="icon-button refresh-button" type="button" aria-label="Refresh documents" onClick={() => void refresh()} disabled={isLoading}>
          <RefreshCw size={17} className={isLoading ? 'spin' : ''} />
        </button>
      </div>

      {error && (
        <div className="inline-alert" role="alert">
          <AlertCircle size={18} /><span>{error}</span>
          <button className="text-button" type="button" onClick={() => void refresh()}>Retry</button>
        </div>
      )}

      {isLoading ? (
        <div className="documents-loading"><span className="spinner" /> Loading your document library…</div>
      ) : error ? (
        <div className="empty-library">
          <div className="empty-library-icon"><AlertCircle size={25} /></div>
          <h3>Document list unavailable</h3>
          <p>Retry the request to check your document library.</p>
          <button className="button button-secondary" type="button" onClick={() => void refresh()}>Retry</button>
        </div>
      ) : documents.length === 0 ? (
        <div className="empty-library">
          <div className="empty-library-icon"><FileText size={28} /></div>
          <h3>No brochures yet</h3>
          <p>Upload a Hyundai PDF brochure to see its extracted text and processing status here.</p>
          <button className="button button-secondary" type="button" onClick={() => inputRef.current?.click()}>Choose a PDF</button>
        </div>
      ) : (
        <div className="document-list">
          {documents.map((document) => (
            <article className="document-card" key={document.id}>
              <div className="document-card-main">
                <div className="document-file-icon"><FileText size={21} /></div>
                <div className="document-info">
                  <strong title={document.original_filename}>{document.original_filename}</strong>
                  <div className="document-meta">
                    <span>{document.vehicle_model || 'Model not identified'}</span>
                    <span className="meta-separator" />
                    <span>{formatDate(document.upload_date)}</span>
                    <span className="meta-separator" />
                    <span>{document.total_chunks} {document.total_chunks === 1 ? 'chunk' : 'chunks'}</span>
                  </div>
                  {document.processing_error && <span className="document-hint">{document.processing_error}</span>}
                </div>
                <DocumentStatus status={document.processing_status} />
                <div className="document-actions">
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`${expandedDocument?.id === document.id ? 'Hide' : 'View'} extracted text for ${document.original_filename}`}
                    title="View extracted text"
                    onClick={() => void toggleDetails(document.id)}
                  >
                    {expandedDocument?.id === document.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  <button
                    className="icon-button icon-button-danger"
                    type="button"
                    aria-label={`Delete ${document.original_filename}`}
                    title="Delete document"
                    onClick={() => setDeleteCandidate(document)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
              {expandedDocument?.id === document.id && (
                <div className="chunk-details">
                  <div className="chunk-details-heading"><strong>Extracted text</strong><span>{expandedDocument.chunks.length} chunks</span></div>
                  {expandedDocument.chunks.length ? expandedDocument.chunks.map((chunk) => (
                    <div className="chunk-preview" key={chunk.id}>
                      <div><span>Chunk {chunk.chunk_index + 1}</span><span>Page {chunk.page_number ?? '—'}</span></div>
                      <p>{chunk.chunk_text}</p>
                    </div>
                  )) : <p className="muted-copy">No selectable text was extracted from this PDF.</p>}
                </div>
              )}
              {detailsLoading && detailsDocumentId === document.id && (
                <div className="chunk-details-loading"><span className="spinner" /> Loading extracted text…</div>
              )}
            </article>
          ))}
        </div>
      )}

      <div className="privacy-note"><CheckCircle2 size={16} /><span>Brochures are private to your account. Files are stored securely in the local backend.</span></div>
      {deleteCandidate && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && deletingDocumentId === null) {
              setDeleteCandidate(null)
            }
          }}
        >
          <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
            <div className="confirm-dialog-icon"><Trash2 size={21} /></div>
            <span className="eyebrow">DOCUMENT LIBRARY</span>
            <h3 id="delete-dialog-title">Delete this brochure?</h3>
            <p><strong>{deleteCandidate.original_filename}</strong> and its extracted text will be permanently removed.</p>
            <div className="confirm-dialog-actions">
              <button
                className="button button-secondary"
                type="button"
                autoFocus
                disabled={deletingDocumentId !== null}
                onClick={() => setDeleteCandidate(null)}
              >
                Keep brochure
              </button>
              <button
                className="button button-danger"
                type="button"
                disabled={deletingDocumentId !== null}
                onClick={() => void deleteDocument(deleteCandidate)}
              >
                {deletingDocumentId === deleteCandidate.id ? 'Deleting…' : 'Delete brochure'}
              </button>
            </div>
          </section>
        </div>
      )}
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}
