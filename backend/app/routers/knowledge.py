import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Document, User
from app.schemas_knowledge import (
    AssistantRequest,
    AssistantResponse,
    BrochureEvidenceResponse,
    ComparisonCategoryResponse,
    ComparisonRequest,
    ComparisonResponse,
    RecommendationCandidateResponse,
    RecommendationRequest,
    RecommendationResponse,
)
from app.services.brochure_search import BrochureEvidence, search_brochures

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["brochure intelligence"])
COMPARISON_CATEGORIES = {
    "Engine": "engine motor displacement power torque transmission",
    "Safety": "safety airbags braking abs stability crash",
    "Comfort": "comfort seats seating climate air conditioning",
    "Technology": "technology infotainment touchscreen connectivity",
    "Performance": "performance acceleration mileage fuel efficiency",
}
PREFERENCE_TERMS = {
    "family_size": {
        "1-2": "two seats two seater",
        "3-4": "four seats five seats seating",
        "5-6": "six seats six seater seven seats",
        "7+": "seven seats seven seater eight seats",
    },
    "usage": {
        "city": "city urban compact mileage",
        "highway": "highway long distance cruising",
        "mixed": "city highway mileage",
        "business": "business commercial comfort",
    },
    "fuel": {
        "petrol": "petrol gasoline",
        "diesel": "diesel",
        "cng": "cng compressed natural gas",
        "no-preference": "",
    },
}


def _evidence_response(evidence: BrochureEvidence) -> BrochureEvidenceResponse:
    return BrochureEvidenceResponse(
        document_id=evidence.document_id,
        filename=evidence.filename,
        vehicle_model=evidence.vehicle_model,
        chunk_index=evidence.chunk_index,
        page_number=evidence.page_number,
        excerpt=evidence.excerpt,
    )


def _search_or_report_error(
    db: Session,
    user_id: int,
    query: str,
    *,
    vehicle_model: str | None = None,
    limit: int = 4,
) -> list[BrochureEvidence]:
    try:
        return search_brochures(
            db, user_id, query, vehicle_model=vehicle_model, limit=limit
        )
    except SQLAlchemyError as error:
        logger.exception("Could not search uploaded brochures.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not search your uploaded brochures.",
        ) from error


@router.post("/assistant/ask", response_model=AssistantResponse)
def ask_assistant(
    payload: AssistantRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssistantResponse:
    evidence = _search_or_report_error(db, current_user.id, payload.question)
    message = (
        "Here are the closest matching excerpts from your uploaded brochures."
        if evidence
        else "I couldn't find matching information in your uploaded brochures."
    )
    return AssistantResponse(
        message=message,
        evidence=[_evidence_response(item) for item in evidence],
    )


@router.post("/vehicles/compare", response_model=ComparisonResponse)
def compare_vehicles(
    payload: ComparisonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComparisonResponse:
    if payload.first_model.casefold() == payload.second_model.casefold():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Choose two different vehicle models.",
        )

    categories = []
    for category, terms in COMPARISON_CATEGORIES.items():
        first = _search_or_report_error(
            db, current_user.id, terms, vehicle_model=payload.first_model, limit=1
        )
        second = _search_or_report_error(
            db, current_user.id, terms, vehicle_model=payload.second_model, limit=1
        )
        categories.append(
            ComparisonCategoryResponse(
                category=category,
                first_evidence=_evidence_response(first[0]) if first else None,
                second_evidence=_evidence_response(second[0]) if second else None,
            )
        )
    return ComparisonResponse(
        first_model=payload.first_model,
        second_model=payload.second_model,
        categories=categories,
    )


@router.post("/vehicles/recommendations", response_model=RecommendationResponse)
def recommend_vehicles(
    payload: RecommendationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    criteria: dict[str, str] = {}
    if payload.family_size:
        criteria["family_size"] = PREFERENCE_TERMS["family_size"][payload.family_size]
    if payload.usage:
        criteria["usage"] = PREFERENCE_TERMS["usage"][payload.usage]
    if payload.fuel and payload.fuel != "no-preference":
        criteria["fuel"] = PREFERENCE_TERMS["fuel"][payload.fuel]
    if payload.safety >= 3:
        criteria["safety"] = "safety airbags braking stability"
    if payload.comfort >= 3:
        criteria["comfort"] = "comfort seats seating climate"

    try:
        documents = list(
            db.scalars(
                select(Document)
                .where(
                    Document.user_id == current_user.id,
                    Document.processing_status == "completed",
                    Document.vehicle_model.is_not(None),
                )
                .order_by(Document.upload_date.desc(), Document.id.desc())
            )
        )
    except SQLAlchemyError as error:
        logger.exception("Could not list brochure models for recommendations.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not search your uploaded brochures.",
        ) from error

    models = list(dict.fromkeys(document.vehicle_model for document in documents))
    candidates: list[RecommendationCandidateResponse] = []
    for model in models:
        matched_preferences: list[str] = []
        evidence: list[BrochureEvidenceResponse] = []
        for preference, terms in criteria.items():
            matches = _search_or_report_error(
                db, current_user.id, terms, vehicle_model=model, limit=1
            )
            if matches:
                matched_preferences.append(preference)
                evidence.append(_evidence_response(matches[0]))
        if matched_preferences:
            candidates.append(
                RecommendationCandidateResponse(
                    vehicle_model=model,
                    matched_preferences=matched_preferences,
                    evidence=evidence,
                )
            )

    candidates.sort(key=lambda candidate: len(candidate.matched_preferences), reverse=True)
    unsupported = ["budget"] if payload.budget is not None else []
    message = (
        "These models have brochure evidence matching your selected preferences."
        if candidates
        else "No uploaded brochure contains evidence matching your selected preferences."
    )
    if unsupported:
        message += " Budget cannot be evaluated from the currently indexed brochure data."
    return RecommendationResponse(
        message=message,
        candidates=candidates,
        unsupported_preferences=unsupported,
    )
