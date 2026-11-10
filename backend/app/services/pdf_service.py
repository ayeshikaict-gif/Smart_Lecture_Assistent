import os
import json
from typing import List, Dict, Any
from pypdf import PdfReader

class PDFService:
    @staticmethod
    def extract_text_from_pdf(pdf_path: str) -> Dict[str, Any]:
        """
        Extracts text from a lecture slides PDF file page by page.
        Returns a dict containing page count, full concatenated text, and a list of per-page items.
        """
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(f"PDF file not found at: {pdf_path}")

        reader = PdfReader(pdf_path)
        pages_data: List[Dict[str, Any]] = []
        full_text_list: List[str] = []

        for index, page in enumerate(reader.pages):
            page_num = index + 1
            raw_text = page.extract_text() or ""
            clean_text = raw_text.strip()
            
            # Simple heuristic for slide title (first line)
            lines = [line.strip() for line in clean_text.splitlines() if line.strip()]
            slide_title = lines[0] if lines else f"Slide {page_num}"
            bullet_points = lines[1:] if len(lines) > 1 else []

            pages_data.append({
                "page": page_num,
                "title": slide_title,
                "text": clean_text,
                "bullet_points": bullet_points
            })
            
            if clean_text:
                full_text_list.append(f"[Slide {page_num}: {slide_title}]\n{clean_text}")

        total_pages = len(reader.pages)
        full_text = "\n\n".join(full_text_list)

        return {
            "page_count": total_pages,
            "full_text": full_text,
            "pages": pages_data,
            "pages_json": json.dumps(pages_data)
        }

pdf_service = PDFService()
