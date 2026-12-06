import re
from dataclasses import dataclass

import pymupdf

CHUNK_WORDS = 600
CHUNK_OVERLAP_WORDS = 100
VEHICLE_MODELS = {
    "alcazar": "Alcazar",
    "creta": "Creta",
    "i20": "i20",
    "aura": "Aura",
    "venue": "Venue",
    "verna": "Verna",
}


class PDFProcessingError(Exception):
    """Raised when a PDF cannot be read or processed."""


@dataclass(frozen=True)
class ExtractedChunk:
    text: str
    index: int
    page_number: int | None


@dataclass(frozen=True)
class PDFProcessingResult:
    vehicle_model: str | None
    chunks: list[ExtractedChunk]


def identify_vehicle_model(text: str) -> str | None:
    model_pattern = "|".join(re.escape(model) for model in VEHICLE_MODELS)
    match = re.search(
        rf"(?<![A-Za-z0-9])(?:Hyundai\s+)?({model_pattern})(?![A-Za-z0-9])",
        text,
        flags=re.IGNORECASE,
    )
    if match is None:
        return None
    return VEHICLE_MODELS[match.group(1).lower()]


def extract_pdf_content(pdf_bytes: bytes) -> PDFProcessingResult:
    try:
        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as pdf:
            if pdf.is_encrypted:
                raise PDFProcessingError("Password-protected PDFs are not supported.")
            if pdf.page_count == 0:
                raise PDFProcessingError("The PDF contains no pages.")

            page_words: list[tuple[str, int]] = []
            page_texts: list[str] = []
            for page_number, page in enumerate(pdf, start=1):
                page_text = page.get_text("text")
                page_texts.append(page_text)
                page_words.extend(
                    (word, page_number) for word in page_text.split()
                )
    except PDFProcessingError:
        raise
    except (pymupdf.FileDataError, RuntimeError, ValueError) as error:
        raise PDFProcessingError("The PDF is corrupted or could not be read.") from error

    extracted_chunks: list[ExtractedChunk] = []
    step = CHUNK_WORDS - CHUNK_OVERLAP_WORDS
    for chunk_index, start in enumerate(range(0, len(page_words), step)):
        end = min(start + CHUNK_WORDS, len(page_words))
        chunk_words = page_words[start:end]
        if not chunk_words:
            continue
        extracted_chunks.append(
            ExtractedChunk(
                text=" ".join(word for word, _ in chunk_words),
                index=chunk_index,
                page_number=chunk_words[0][1],
            )
        )
        if end == len(page_words):
            break

    return PDFProcessingResult(
        vehicle_model=identify_vehicle_model("\n".join(page_texts)),
        chunks=extracted_chunks,
    )
