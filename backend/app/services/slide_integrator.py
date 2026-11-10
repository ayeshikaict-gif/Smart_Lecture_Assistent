import json
from typing import List, Dict, Any, Optional
from app.config import settings

class SlideIntegrator:
    @staticmethod
    def integrate_slides_and_transcript(
        slide_pages: List[Dict[str, Any]],
        transcript_segments: List[Dict[str, Any]],
        lecture_title: str
    ) -> Dict[str, Any]:
        """
        Integrates lecture slides and spoken lecture transcript.
        For each slide or topic, produces:
        - slide_title
        - slide_content: Exact points available on slides
        - spoken_explanation: Additional spoken details, definitions, examples given verbally by lecturer
        - combined_notes: Comprehensive unified study material
        - has_additional_spoken_detail: True/False
        """
        integrated_items: List[Dict[str, Any]] = []

        if not slide_pages:
            # Fallback if no slides were uploaded: group transcript segments by topic
            return SlideIntegrator._integrate_transcript_only(transcript_segments, lecture_title)

        for page in slide_pages:
            p_num = page.get("page", 1)
            p_title = page.get("title", f"Slide {p_num}")
            p_text = page.get("text", "")
            bullets = page.get("bullet_points", [])

            # Format Slide Content
            if bullets:
                slide_content_formatted = "\n".join([f"• {b}" for b in bullets])
            elif p_text:
                slide_content_formatted = p_text
            else:
                slide_content_formatted = "*(No text extracted on this slide - graphical or diagram slide)*"

            # Match corresponding spoken segments
            matching_segments = [
                s for s in transcript_segments 
                if s.get("slide_reference") == p_num or (p_title.lower() in s.get("text", "").lower())
            ]

            spoken_lines = []
            has_extra = False
            
            if matching_segments:
                for seg in matching_segments:
                    t_str = f"[{int(seg.get('start_time', 0) // 60):02d}:{int(seg.get('start_time', 0) % 60):02d}]"
                    text = seg.get("text", "").strip()
                    spoken_lines.append(f"{t_str} {text}")
                
                spoken_explanation = "\n\n".join(spoken_lines)
                has_extra = True
            else:
                spoken_explanation = "*(No verbal discussion directly linked to this slide was detected in the recording)*"

            # Generate Combined Study Notes
            if has_extra:
                combined_notes = (
                    f"### {p_title} — Comprehensive Study Notes\n\n"
                    f"**Core Concepts (From Slide {p_num}):**\n{slide_content_formatted}\n\n"
                    f"**Lecturer's Verbal Insights & Practical Notes:**\n"
                    f"During the lecture, the instructor expanded upon these points by clarifying practical implementation details and highlighting potential examination focus areas:\n"
                    + "\n".join([f"> \"{s.get('text')}\"" for s in matching_segments]) + "\n\n"
                    f"**Key Takeaway:** Make sure to integrate both the slide definitions and the verbal clarifications above when answering questions on {p_title}."
                )
            else:
                combined_notes = (
                    f"### {p_title}\n\n"
                    f"{slide_content_formatted}\n\n"
                    f"*(Note: Spoken lecture audio did not emphasize extra verbal details for this specific slide.)*"
                )

            integrated_items.append({
                "slide_number": p_num,
                "slide_title": p_title,
                "slide_content": slide_content_formatted,
                "spoken_explanation": spoken_explanation,
                "combined_notes": combined_notes,
                "has_additional_spoken_detail": has_extra
            })

        return {
            "lecture_title": lecture_title,
            "total_slides_processed": len(slide_pages),
            "items": integrated_items
        }

    @staticmethod
    def _integrate_transcript_only(transcript_segments: List[Dict[str, Any]], lecture_title: str) -> Dict[str, Any]:
        """Groups transcript segments into conceptual blocks when no slides were provided."""
        integrated_items: List[Dict[str, Any]] = []
        chunk_size = max(2, len(transcript_segments) // 4) if transcript_segments else 1
        
        for idx in range(0, max(1, len(transcript_segments)), chunk_size):
            group = transcript_segments[idx:idx + chunk_size]
            if not group:
                continue
            
            block_num = (idx // chunk_size) + 1
            t_start = group[0].get("start_time", 0.0)
            t_str = f"[{int(t_start // 60):02d}:{int(t_start % 60):02d}]"
            
            spoken_text = " ".join([g.get("text", "") for g in group])
            
            integrated_items.append({
                "slide_number": block_num,
                "slide_title": f"Lecture Section {block_num} {t_str}",
                "slide_content": "*(No slide PDF uploaded for this lecture. Notes derived directly from spoken recording.)*",
                "spoken_explanation": spoken_text,
                "combined_notes": f"### Section {block_num} Summary\n\n{spoken_text}",
                "has_additional_spoken_detail": True
            })

        return {
            "lecture_title": lecture_title,
            "total_slides_processed": 0,
            "items": integrated_items
        }

slide_integrator = SlideIntegrator()
