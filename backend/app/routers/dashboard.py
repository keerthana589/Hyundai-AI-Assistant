import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Document, DocumentChunk, User
from app.schemas import DashboardStatsResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardStatsResponse:
    user_documents = select(Document.id).where(Document.user_id == current_user.id)

    try:
        uploaded_brochures = db.scalar(
            select(func.count(Document.id)).where(Document.user_id == current_user.id)
        )
        processed_documents = db.scalar(
            select(func.count(Document.id)).where(
                Document.user_id == current_user.id,
                Document.processing_status == "completed",
            )
        )
        extracted_chunks = db.scalar(
            select(func.count(DocumentChunk.id)).where(
                DocumentChunk.document_id.in_(user_documents)
            )
        )
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve dashboard statistics.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve dashboard statistics.",
        ) from error

    return DashboardStatsResponse(
        uploaded_brochures=uploaded_brochures or 0,
        processed_documents=processed_documents or 0,
        extracted_chunks=extracted_chunks or 0,
    )
