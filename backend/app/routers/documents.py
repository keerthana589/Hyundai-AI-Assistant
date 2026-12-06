import hashlib
import logging
import re
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Document, DocumentChunk, User
from app.schemas import DocumentDetailResponse, DocumentResponse
from app.services.pdf_processing import PDFProcessingError, extract_pdf_content

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/documents", tags=["documents"])
UPLOAD_DIRECTORY = Path(__file__).resolve().parents[2] / "uploads"
MAX_FILE_SIZE = 15 * 1024 * 1024
READ_CHUNK_SIZE = 1024 * 1024


async def _read_pdf_upload(upload: UploadFile) -> bytes:
    filename = upload.filename or ""
    if Path(filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF files are accepted.",
        )

    parts: list[bytes] = []
    total_size = 0
    while True:
        part = await upload.read(READ_CHUNK_SIZE)
        if not part:
            break
        total_size += len(part)
        if total_size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="PDF files must not exceed 15 MB.",
            )
        parts.append(part)

    pdf_bytes = b"".join(parts)
    if b"%PDF-" not in pdf_bytes[:1024]:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="The uploaded file does not contain a valid PDF signature.",
        )
    return pdf_bytes


def _safe_original_filename(filename: str) -> str:
    basename = Path(filename).name
    basename = re.sub(r"[\x00-\x1f\x7f]", "", basename).strip()
    return (basename or "brochure.pdf")[:255]


def _document_for_user(
    document_id: int,
    user_id: int,
    db: Session,
) -> Document:
    try:
        document = db.scalar(
            select(Document).where(
                Document.id == document_id,
                Document.user_id == user_id,
            )
        )
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve document metadata.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve the document.",
        ) from error
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )
    return document


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    file: Annotated[UploadFile, File(description="PDF brochure, up to 15 MB")],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Document:
    pdf_bytes = await _read_pdf_upload(file)
    content_sha256 = hashlib.sha256(pdf_bytes).hexdigest()

    try:
        existing_document = db.scalar(
            select(Document.id).where(
                Document.user_id == current_user.id,
                Document.content_sha256 == content_sha256,
            )
        )
    except SQLAlchemyError as error:
        logger.exception("Could not check for a duplicate document.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not check whether this PDF was already uploaded.",
        ) from error
    if existing_document is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already uploaded this PDF.",
        )

    try:
        processing_result = extract_pdf_content(pdf_bytes)
    except PDFProcessingError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error

    filename = f"{uuid.uuid4().hex}.pdf"
    file_path = UPLOAD_DIRECTORY / filename
    try:
        UPLOAD_DIRECTORY.mkdir(parents=True, exist_ok=True)
        with file_path.open("xb") as stored_file:
            stored_file.write(pdf_bytes)
    except OSError as error:
        file_path.unlink(missing_ok=True)
        logger.exception("Could not store uploaded PDF.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not store the uploaded PDF.",
        ) from error

    if processing_result.chunks:
        processing_status = "completed"
        processing_error = None
    else:
        processing_status = "no_text"
        processing_error = (
            "No selectable text was found. Scanned PDFs require OCR, which is not "
            "supported yet."
        )

    document = Document(
        user_id=current_user.id,
        filename=filename,
        original_filename=_safe_original_filename(file.filename or ""),
        vehicle_model=processing_result.vehicle_model,
        processing_status=processing_status,
        processing_error=processing_error,
        total_chunks=len(processing_result.chunks),
        content_sha256=content_sha256,
        chunks=[
            DocumentChunk(
                chunk_text=chunk.text,
                chunk_index=chunk.index,
                page_number=chunk.page_number,
            )
            for chunk in processing_result.chunks
        ],
    )
    db.add(document)
    try:
        db.commit()
        db.refresh(document)
    except IntegrityError as error:
        db.rollback()
        file_path.unlink(missing_ok=True)
        duplicate = db.scalar(
            select(Document.id).where(
                Document.user_id == current_user.id,
                Document.content_sha256 == content_sha256,
            )
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You have already uploaded this PDF.",
            ) from error
        logger.exception("Could not save uploaded document metadata.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save the uploaded document.",
        ) from error
    except SQLAlchemyError as error:
        db.rollback()
        file_path.unlink(missing_ok=True)
        logger.exception("Could not save uploaded document metadata.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save the uploaded document.",
        ) from error
    return document


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Document]:
    try:
        return list(
            db.scalars(
                select(Document)
                .where(Document.user_id == current_user.id)
                .order_by(Document.upload_date.desc(), Document.id.desc())
            )
        )
    except SQLAlchemyError as error:
        logger.exception("Could not list documents.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not list documents.",
        ) from error


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Document:
    return _document_for_user(document_id, current_user.id, db)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    document = _document_for_user(document_id, current_user.id, db)
    file_path = UPLOAD_DIRECTORY / document.filename

    try:
        db.delete(document)
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        logger.exception("Could not delete document metadata.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not delete the document.",
        ) from error

    try:
        file_path.unlink(missing_ok=True)
    except OSError as error:
        logger.exception("Document was removed from the database, but its file remains.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document metadata was deleted, but the stored file could not be removed.",
        ) from error
