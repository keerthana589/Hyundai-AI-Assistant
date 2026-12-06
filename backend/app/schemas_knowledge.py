from typing import Literal

from pydantic import BaseModel, Field


class AssistantRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)


class BrochureEvidenceResponse(BaseModel):
    document_id: int
    filename: str
    vehicle_model: str | None
    chunk_index: int
    page_number: int | None
    excerpt: str


class AssistantResponse(BaseModel):
    message: str
    evidence: list[BrochureEvidenceResponse]


class ComparisonRequest(BaseModel):
    first_model: str = Field(min_length=1, max_length=50)
    second_model: str = Field(min_length=1, max_length=50)


class ComparisonCategoryResponse(BaseModel):
    category: str
    first_evidence: BrochureEvidenceResponse | None
    second_evidence: BrochureEvidenceResponse | None


class ComparisonResponse(BaseModel):
    first_model: str
    second_model: str
    categories: list[ComparisonCategoryResponse]


class RecommendationRequest(BaseModel):
    budget: int | None = Field(default=None, ge=0, le=100_000_000)
    family_size: Literal["1-2", "3-4", "5-6", "7+"] | None = None
    usage: Literal["city", "highway", "mixed", "business"] | None = None
    fuel: Literal["petrol", "diesel", "cng", "no-preference"] | None = None
    safety: int = Field(default=3, ge=1, le=5)
    comfort: int = Field(default=3, ge=1, le=5)


class RecommendationCandidateResponse(BaseModel):
    vehicle_model: str
    matched_preferences: list[str]
    evidence: list[BrochureEvidenceResponse]


class RecommendationResponse(BaseModel):
    message: str
    candidates: list[RecommendationCandidateResponse]
    unsupported_preferences: list[str]
