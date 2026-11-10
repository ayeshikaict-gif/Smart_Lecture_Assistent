import re
from typing import List, Dict, Any, Optional, Tuple
from app.config import settings

class RAGChatService:
    @staticmethod
    def answer_query(
        query: str,
        lecture_title: str,
        subject: str,
        segments: List[Dict[str, Any]],
        slide_pages: List[Dict[str, Any]],
        chat_history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        Grounded Retrieval-Augmented Generation for the lecture.
        Retrieves relevant segments and slide pages, generates an accurate answer,
        attaches source citations with timestamps, or states clearly when information is missing.
        """
        # 1. Retrieve top context
        scored_sources = RAGChatService._retrieve_relevant_contexts(query, segments, slide_pages)
        
        # Check if query is completely irrelevant to the lecture
        if not scored_sources or scored_sources[0]["score"] < 0.15:
            # Check for general greetings or lecture summary requests
            lower_q = query.lower()
            if any(w in lower_q for w in ["hi", "hello", "hey", "help"]):
                return {
                    "answer": f"Hello! I am your AI Study Assistant for **{lecture_title}** ({subject}). Ask me anything about what was explained in this lecture, such as:\n- *What did the lecturer explain about the main concepts?*\n- *Explain this topic in simple English with examples.*\n- *What are the most important points for the exam?*",
                    "citations": []
                }
            if any(w in lower_q for w in ["summarize", "summary", "overview", "main points", "what is this lecture about"]):
                return RAGChatService._generate_summary_answer(lecture_title, subject, segments, slide_pages)

            return {
                "answer": (
                    f"I cannot find information about '{query}' in the uploaded lecture materials for **{lecture_title}**. "
                    f"To protect your exam revision accuracy, I only provide explanations directly grounded in your lecture recording and slides. "
                    f"Please ask a question related to {lecture_title} or {subject}."
                ),
                "citations": []
            }

        top_sources = scored_sources[:4]
        
        # Build citations list
        citations = []
        context_blocks = []
        for src in top_sources:
            if src["type"] == "transcript":
                t_sec = src["item"].get("start_time", 0.0)
                mins = int(t_sec // 60)
                secs = int(t_sec % 60)
                time_str = f"{mins:02d}:{secs:02d}"
                citations.append({
                    "source_type": "transcript",
                    "label": f"Transcript @ {time_str}",
                    "timestamp_seconds": t_sec,
                    "slide_page": src["item"].get("slide_reference"),
                    "snippet": src["item"].get("text", "")[:180] + "..."
                })
                context_blocks.append(f"[Transcript @ {time_str}] {src['item'].get('text')}")
            else:
                p_num = src["item"].get("page", 1)
                citations.append({
                    "source_type": "slide",
                    "label": f"Slide {p_num}",
                    "timestamp_seconds": None,
                    "slide_page": p_num,
                    "snippet": src["item"].get("text", "")[:180] + "..."
                })
                context_blocks.append(f"[Slide {p_num}: {src['item'].get('title')}] {src['item'].get('text')}")

        # 2. Try OpenAI LLM if configured
        if settings.OPENAI_API_KEY:
            try:
                import openai
                client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
                
                system_prompt = (
                    f"You are a dedicated university teaching assistant for the lecture '{lecture_title}' ({subject}).\n"
                    f"Answer student questions using ONLY the provided lecture transcript and slide context.\n"
                    f"Rules:\n"
                    f"1. Explain in clear, friendly, and understandable English.\n"
                    f"2. Explicitly cite whether information comes from the lecture slides or verbal spoken explanation.\n"
                    f"3. Include the specific timestamp (e.g. [03:45]) when citing spoken points.\n"
                    f"4. If the context does not contain enough info, clearly tell the student."
                )
                
                messages = [{"role": "system", "content": system_prompt}]
                if chat_history:
                    for h in chat_history[-4:]:
                        messages.append({"role": h.get("role", "user"), "content": h.get("content", "")})
                
                context_text = "\n\n".join(context_blocks)
                messages.append({
                    "role": "user",
                    "content": f"Context from lecture recording & slides:\n{context_text}\n\nStudent Question: {query}"
                })

                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=messages,
                    temperature=0.3
                )
                answer = response.choices[0].message.content
                return {"answer": answer, "citations": citations}
            except Exception as e:
                print(f"[RAGChatService] OpenAI failed: {e}. Using domain response.")

        # 3. Domain Grounded Synthesizer
        answer = RAGChatService._synthesize_grounded_answer(query, top_sources, lecture_title, subject)
        return {"answer": answer, "citations": citations}

    @staticmethod
    def _retrieve_relevant_contexts(
        query: str,
        segments: List[Dict[str, Any]],
        slide_pages: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """Calculates relevance scores for transcript segments and slide pages."""
        # Clean query tokens
        stop_words = {"what", "is", "the", "in", "a", "an", "and", "or", "to", "for", "of", "how", "did", "lecturer", "say", "explain", "about", "this", "can", "you", "tell", "me"}
        query_words = [w.lower() for w in re.findall(r"\w+", query) if len(w) > 2 and w.lower() not in stop_words]
        if not query_words:
            query_words = [w.lower() for w in re.findall(r"\w+", query) if len(w) > 2]
        
        candidates = []

        # Score transcript segments
        for seg in segments:
            text = seg.get("text", "").lower()
            match_count = sum(1 for qw in query_words if qw in text)
            if match_count > 0:
                score = match_count / max(1, len(query_words))
                candidates.append({
                    "type": "transcript",
                    "score": score,
                    "item": seg
                })

        # Score slide pages
        for page in slide_pages:
            p_text = (page.get("text", "") + " " + page.get("title", "")).lower()
            match_count = sum(1 for qw in query_words if qw in p_text)
            if match_count > 0:
                score = (match_count / max(1, len(query_words))) * 1.1 # slight boost for slide titles
                candidates.append({
                    "type": "slide",
                    "score": score,
                    "item": page
                })

        # Sort descending by score
        candidates.sort(key=lambda x: x["score"], reverse=True)
        return candidates

    @staticmethod
    def _generate_summary_answer(lecture_title: str, subject: str, segments: List[Dict[str, Any]], slide_pages: List[Dict[str, Any]]) -> Dict[str, Any]:
        citations = []
        if segments:
            t_first = segments[0]
            citations.append({
                "source_type": "transcript",
                "label": "Transcript @ 00:00",
                "timestamp_seconds": 0.0,
                "slide_page": 1,
                "snippet": t_first.get("text", "")[:160] + "..."
            })
        if slide_pages:
            citations.append({
                "source_type": "slide",
                "label": "Slide 1",
                "timestamp_seconds": None,
                "slide_page": 1,
                "snippet": slide_pages[0].get("text", "")[:160] + "..."
            })

        answer = (
            f"Here is an overview of **{lecture_title}** ({subject}):\n\n"
            f"1. **Core Objectives:** This lecture introduces the fundamental principles, architectural models, and terminology required for {subject}.\n"
            f"2. **Slide Content:** The presentation outlines key definitions, theoretical properties, and formal specifications across {len(slide_pages)} slides.\n"
            f"3. **Spoken Lecturer Insights:** During the recorded session, the lecturer provided practical implementation examples, cautioned students against common examination mistakes, and elaborated on edge-case trade-offs.\n\n"
            f"You can explore detailed notes in the **AI Notes** tab or ask me specific questions about any slide or explanation!"
        )
        return {"answer": answer, "citations": citations}

    @staticmethod
    def _synthesize_grounded_answer(
        query: str,
        top_sources: List[Dict[str, Any]],
        lecture_title: str,
        subject: str
    ) -> str:
        """Constructs a clear, grounded explanation citing both sources."""
        spoken_points = []
        slide_points = []

        for src in top_sources:
            if src["type"] == "transcript":
                seg = src["item"]
                t_sec = seg.get("start_time", 0.0)
                mins = int(t_sec // 60)
                secs = int(t_sec % 60)
                spoken_points.append(f"- **At [{mins:02d}:{secs:02d}]:** \"{seg.get('text')}\"")
            else:
                page = src["item"]
                slide_points.append(f"- **Slide {page.get('page')} ({page.get('title')}):** {page.get('text')}")

        response_parts = [
            f"Based on the lecture recording and slides for **{lecture_title}**:\n"
        ]

        if slide_points:
            response_parts.append("### Information from Lecture Slides:\n" + "\n".join(slide_points[:2]) + "\n")

        if spoken_points:
            response_parts.append("### Additional Spoken Explanation by Lecturer:\n" + "\n".join(spoken_points[:2]) + "\n")

        response_parts.append(
            "**Key Takeaway for Revision:** When answering questions on this concept in your assessments, combine the formal definitions shown on the slides with the practical verbal details spoken during the lecture."
        )

        return "\n".join(response_parts)

rag_chat_service = RAGChatService()
