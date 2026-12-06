import re
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk

WORD_PATTERN = re.compile(r"[a-z0-9]+", re.IGNORECASE)
STOP_WORDS = {
    "about",
    "and",
    "are",
    "can",
    "compare",
    "for",
    "from",
    "how",
    "into",
    "its",
    "much",
    "that",
    "the",
    "their",
    "them",
    "this",
    "what",
    "when",
    "which",
    "with",
}


@dataclass(frozen=True)
class BrochureEvidence:
    document_id: int
    filename: str
    vehicle_model: str | None
    chunk_index: int
    page_number: int | None
    excerpt: str
    score: int


def search_brochures(
    db: Session,
    user_id: int,
    query: str,
    *,
    vehicle_model: str | None = None,
    limit: int = 4,
) -> list[BrochureEvidence]:
    statement = (
        select(Document, DocumentChunk)
        .join(DocumentChunk, DocumentChunk.document_id == Document.id)
        .where(
            Document.user_id == user_id,
            Document.processing_status == "completed",
        )
    )
    if vehicle_model:
        statement = statement.where(
            func.lower(Document.vehicle_model) == vehicle_model.lower()
        )

    terms = {
        term
        for term in WORD_PATTERN.findall(query.lower())
        if term not in STOP_WORDS and len(term) > 1
    }
    if not terms:
        return []

    matches: list[BrochureEvidence] = []
    for document, chunk in db.execute(statement):
        chunk_terms = WORD_PATTERN.findall(chunk.chunk_text.lower())
        score = sum(chunk_terms.count(term) for term in terms)
        if score == 0:
            continue
        excerpt = chunk.chunk_text.strip()
        if len(excerpt) > 900:
            excerpt = f"{excerpt[:897].rstrip()}..."
        matches.append(
            BrochureEvidence(
                document_id=document.id,
                filename=document.original_filename,
                vehicle_model=document.vehicle_model,
                chunk_index=chunk.chunk_index,
                page_number=chunk.page_number,
                excerpt=excerpt,
                score=score,
            )
        )

    return sorted(matches, key=lambda evidence: evidence.score, reverse=True)[:limit]
