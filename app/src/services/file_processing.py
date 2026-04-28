# ──────────────────────────────────────────────
# File Processing — Upload file handling utilities
# ──────────────────────────────────────────────
from __future__ import annotations

import base64
from typing import List

from fastapi import UploadFile

IMAGE_TYPES = {
    "image/png", "image/jpeg", "image/jpg",
    "image/gif", "image/webp", "image/bmp",
}

TEXT_EXTENSIONS = {
    ".txt", ".md", ".py", ".js", ".ts", ".jsx", ".tsx", ".css", ".html",
    ".json", ".xml", ".yaml", ".yml", ".csv", ".sql", ".sh", ".bat",
    ".java", ".c", ".cpp", ".h", ".hpp", ".rs", ".go", ".rb", ".php",
    ".env", ".ini", ".cfg", ".toml", ".log", ".r", ".m", ".swift",
}


async def process_uploaded_files(files: List[UploadFile]) -> list[dict]:
    """
    Process uploaded files into content parts suitable for LLM analysis.
    Returns a list of {"type": "image_url"|"text", "data": ..., "name": ...}.
    """
    file_contents = []

    for up_file in files:
        raw = await up_file.read()
        content_type = up_file.content_type or ""
        filename = up_file.filename or "file"
        ext = ("." + filename.rsplit(".", 1)[-1].lower()) if "." in filename else ""

        if content_type in IMAGE_TYPES:
            b64 = base64.b64encode(raw).decode("utf-8")
            data_url = f"data:{content_type};base64,{b64}"
            file_contents.append({
                "type": "image_url",
                "data": data_url,
                "name": filename,
            })
        elif ext in TEXT_EXTENSIONS or content_type.startswith("text/"):
            try:
                text_content = raw.decode("utf-8")
            except UnicodeDecodeError:
                text_content = raw.decode("latin-1")
            file_contents.append({
                "type": "text",
                "data": text_content[:30000],
                "name": filename,
            })
        elif content_type == "application/pdf":
            try:
                text_content = _extract_pdf_text(raw)
                file_contents.append({
                    "type": "text",
                    "data": text_content[:30000],
                    "name": filename,
                })
            except Exception:
                file_contents.append({
                    "type": "text",
                    "data": f"[Binary PDF file: {filename}, {len(raw)} bytes — could not extract text]",
                    "name": filename,
                })
        else:
            file_contents.append({
                "type": "text",
                "data": f"[Binary file: {filename}, type={content_type}, size={len(raw)} bytes]",
                "name": filename,
            })

    return file_contents


def _extract_pdf_text(raw_bytes: bytes) -> str:
    """Best-effort PDF text extraction without heavy dependencies."""
    try:
        import fitz  # PyMuPDF — optional
        doc = fitz.open(stream=raw_bytes, filetype="pdf")
        pages = [page.get_text() for page in doc]
        return "\n\n".join(pages)
    except ImportError:
        pass

    try:
        text = raw_bytes.decode("latin-1")
        clean = "".join(ch if ch.isprintable() or ch in "\n\r\t" else " " for ch in text)
        return clean[:10000]
    except Exception:
        return "[Could not extract PDF text]"
