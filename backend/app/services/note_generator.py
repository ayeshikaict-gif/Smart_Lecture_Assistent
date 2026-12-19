import json
import os
import re
from collections import Counter
from typing import Dict, Any, List, Optional, Tuple
import httpx
from dotenv import dotenv_values
from app.config import settings


_STOP_WORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "where", "why", "how",
    "what", "which", "who", "whom", "whose", "this", "that", "these", "those", "there", "here",
    "is", "are", "was", "were", "be", "been", "being", "am", "have", "has", "had", "do", "does",
    "did", "will", "would", "shall", "should", "can", "could", "may", "might", "must", "need",
    "to", "of", "in", "on", "at", "by", "for", "with", "about", "against", "between", "into",
    "through", "during", "before", "after", "above", "below", "from", "up", "down", "out", "off",
    "over", "under", "again", "further", "once", "all", "any", "both", "each", "few", "more",
    "most", "other", "some", "such", "no", "nor", "not", "only", "own", "same", "so", "than",
    "too", "very", "just", "also", "now", "well", "even", "still", "already", "always", "never",
    "i", "me", "my", "myself", "we", "our", "ours", "you", "your", "yours", "he", "him", "his",
    "she", "her", "hers", "it", "its", "they", "them", "their", "theirs", "us", "one", "two",
    "like", "get", "got", "going", "go", "goes", "went", "make", "makes", "made", "take", "takes",
    "know", "knows", "knew", "think", "thinks", "thought", "see", "sees", "saw", "want", "wants",
    "look", "looks", "use", "used", "using", "say", "says", "said", "tell", "told", "come", "came",
    "thing", "things", "something", "anything", "everything", "nothing", "way", "ways", "time",
    "really", "actually", "basically", "literally", "kind", "sort", "lot", "lots", "much", "many",
    "right", "okay", "yeah", "yes", "well", "mean", "means", "let", "lets", "today", "good",
    "morning", "afternoon", "evening", "everyone", "students", "class", "welcome", "thank",
    "thanks", "please", "because", "since", "while", "though", "although", "however", "therefore",
    "first", "second", "third", "next", "last", "back", "around", "every", "single", "simply",
    "simply", "give", "given", "gives", "put", "keep", "work", "works", "start", "started",
    "talk", "talking", "call", "called", "try", "trying", "feel", "feeling", "point", "part",
    "people", "person", "someone", "new", "old", "big", "small", "great", "different", "another",
}


class NoteGenerator:
    @staticmethod
    def _get_api_key(key_name: str) -> str:
        val = (getattr(settings, key_name, "") or "").strip()
        if val:
            return val
        env_val = (os.getenv(key_name, "") or "").strip()
        if env_val:
            return env_val

        backend_dir = settings.BASE_DIR
        project_root = os.path.dirname(backend_dir)
        for env_path in (
            os.path.join(backend_dir, ".env"),
            os.path.join(project_root, ".env"),
        ):
            if os.path.isfile(env_path):
                try:
                    file_val = (dotenv_values(env_path).get(key_name) or "").strip()
                    if file_val:
                        return file_val
                except Exception:
                    pass
        return ""

    @staticmethod
    def generate_notes(
        note_type: str,
        lecture_title: str,
        subject: str,
        transcript_text: str,
        slide_text: str = "",
        custom_instructions: Optional[str] = None,
    ) -> Dict[str, str]:
        """
        Generates clear, accurate study notes grounded strictly in the uploaded lecture's
        actual audio transcript and optional PDF slides across all 5 study note categories:
        - quick_summary, short_notes, detailed_notes, topic_wise, revision_notes

        Provider priority:
        1. Google Gemini (GEMINI_API_KEY)
        2. Groq Llama (GROQ_API_KEY)
        3. OpenAI GPT (OPENAI_API_KEY)
        4. Transcript-Grounded Academic Synthesis Engine (100% derived from actual transcript)
        """
        clean_slide_text = NoteGenerator._normalize_slide_text(slide_text)
        prompt_instruction = NoteGenerator._get_prompt_instruction(note_type)
        if custom_instructions and custom_instructions.strip():
            prompt_instruction += (
                f"\n\nMANDATORY CUSTOM FOCUS FROM STUDENT: {custom_instructions.strip()}\n"
                f"Include a clearly labeled section addressing this custom focus based on the transcript."
            )

        system_prompt = (
            "You are an expert university academic tutor and technical writer helping students study from their lecture recordings.\n"
            "Rules:\n"
            "1. Generate study notes STRICTLY from the provided lecture transcript and slides.\n"
            "2. Fix obvious speech-to-text typos or filler words silently so the notes read cleanly and professionally.\n"
            "3. Preserve the exact topics, technical terms, definitions, and real-world examples from the transcript.\n"
            "4. Use proper Markdown headings (##, ###), bold key terms (**Term:**), bullet lists, and blockquotes (> **Exam Tip:** ...).\n"
            "5. If the transcript contains Sinhala or Tamil alongside English, preserve technical accuracy and write clear notes.\n"
            "6. NEVER invent an unrelated topic or fabricate content not supported by the transcript."
        )

        user_content = (
            f"Lecture Title: {lecture_title}\n"
            f"Subject: {subject}\n\n"
            f"--- Extracted Slide Content ---\n{clean_slide_text[:4500] if clean_slide_text else 'No slides uploaded'}\n\n"
            f"--- Lecture Audio Transcript ---\n{transcript_text[:18000] if transcript_text else 'No transcript available'}\n\n"
            f"--- Task ({note_type}) ---\n{prompt_instruction}"
        )

        # 1. Google Gemini
        gemini_key = NoteGenerator._get_api_key("GEMINI_API_KEY")
        if gemini_key:
            preferred = NoteGenerator._get_api_key("GEMINI_MODEL")
            models = [m for m in (preferred, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-flash-latest") if m]
            seen = set()
            models = [m for m in models if not (m in seen or seen.add(m))]

            payload = {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_content}]}],
                "generationConfig": {
                    "temperature": 0.25,
                    "maxOutputTokens": 8192 if note_type == "detailed_notes" else 4096,
                },
            }
            for model_name in models:
                try:
                    url = (
                        f"https://generativelanguage.googleapis.com/v1beta/models/"
                        f"{model_name}:generateContent?key={gemini_key}"
                    )
                    with httpx.Client(timeout=60.0) as client:
                        resp = client.post(url, json=payload)
                        if resp.status_code == 200:
                            candidates = resp.json().get("candidates", [])
                            if candidates:
                                parts = candidates[0].get("content", {}).get("parts", [])
                                content = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
                                if content:
                                    title = NoteGenerator._get_default_title(note_type, lecture_title)
                                    return {"title": title, "content": content}
                except Exception as e:
                    print(f"[NoteGenerator] Gemini ({model_name}) error: {e}")

        # 2. Groq
        groq_key = NoteGenerator._get_api_key("GROQ_API_KEY")
        if groq_key:
            try:
                headers = {"Authorization": f"Bearer {groq_key}"}
                payload = {
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.25,
                }
                with httpx.Client(timeout=60.0) as client:
                    resp = client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                    if resp.status_code == 200:
                        content = resp.json()["choices"][0]["message"]["content"].strip()
                        if content:
                            title = NoteGenerator._get_default_title(note_type, lecture_title)
                            return {"title": title, "content": content}
            except Exception as e:
                print(f"[NoteGenerator] Groq error: {e}")

        # 3. OpenAI
        openai_key = NoteGenerator._get_api_key("OPENAI_API_KEY")
        if openai_key:
            try:
                import openai
                client = openai.OpenAI(api_key=openai_key)
                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    temperature=0.25,
                )
                markdown_content = (response.choices[0].message.content or "").strip()
                if markdown_content:
                    title = NoteGenerator._get_default_title(note_type, lecture_title)
                    return {"title": title, "content": markdown_content}
            except Exception as e:
                print(f"[NoteGenerator] OpenAI error: {e}")

        # 4. 100% Transcript-Grounded Synthesis Engine (Zero-key default)
        return NoteGenerator._synthesize_notes(
            note_type=note_type,
            lecture_title=lecture_title,
            subject=subject,
            transcript_text=transcript_text,
            slide_text=clean_slide_text,
            custom_instructions=custom_instructions,
        )

    @staticmethod
    def _normalize_slide_text(slide_text: str) -> str:
        if not slide_text:
            return ""
        stripped = slide_text.strip()
        if stripped.startswith("[") and ("page" in stripped or "title" in stripped):
            try:
                pages_obj = json.loads(stripped)
                extracted_lines = []
                for p in pages_obj:
                    p_title = p.get("title", "")
                    p_text = p.get("text", "")
                    bullet_points = p.get("bullet_points", [])
                    p_bullets = "\n".join([f"- {b}" for b in bullet_points if b and b != p_title])
                    block = f"### Slide {p.get('page', '')}: {p_title}\n"
                    block += p_bullets if p_bullets else p_text
                    extracted_lines.append(block.strip())
                return "\n\n".join(extracted_lines)
            except Exception:
                pass
        return stripped

    @staticmethod
    def _get_prompt_instruction(note_type: str) -> str:
        type_prompts = {
            "quick_summary": (
                "Write a **Quick Summary** containing:\n"
                "1. **Executive Overview** (1 concise paragraph summarizing what the transcript teaches).\n"
                "2. **Core Concepts at a Glance** (4–6 bolded key terms & explanations from the transcript).\n"
                "3. **Key Takeaways** (5 crisp bullet points).\n"
                "4. A blockquote **Exam Tip** highlighting the most important concept."
            ),
            "short_notes": (
                "Write **Short Notes** designed for rapid revision:\n"
                "1. **Key Concepts & Terms** (concise 1-line bolded points from the transcript).\n"
                "2. **High-Yield Revision Bullets** (short, scannable facts and distinctions).\n"
                "3. **Notable Examples** mentioned in the lecture."
            ),
            "detailed_notes": (
                "Write **Deep, Comprehensive Detailed Study Notes** resembling a thorough university textbook chapter / full study guide (aim for rich depth, not a brief summary):\n"
                "1. **Introduction & Learning Objectives** (2-paragraph overview of the lecture's scope and significance + 5–6 clear learning objectives).\n"
                "2. **Complete Section-by-Section Deep Dive** (numbered subsections `### 2.1 ...`, `### 2.2 ...`, etc. covering EVERY major topic discussed across the entire transcript from start to finish. For each subsection, write a thorough multi-sentence explanation of how and why it works, bold key terms, and include supporting details).\n"
                "3. **Key Mechanisms, Comparisons & Cause-and-Effect Relationships** (explain underlying principles, contrasts, and trade-offs).\n"
                "4. **Practical Examples & Real-World Applications** (walk through concrete examples and scenarios mentioned in the lecture).\n"
                "5. **Key Terms Glossary** (clear definitions of all important concepts introduced).\n"
                "6. **Summary & Exam Preparation Strategy** (how the ideas connect + key exam takeaways)."
            ),
            "topic_wise": (
                "Write **Topic-Wise Notes** organized as distinct modules (`## Module 1: ...`, `## Module 2: ...`, etc.) based on the real topics in the transcript.\n"
                "For each module include: **Core Explanation**, **Details & Examples**, and **Key Point to Remember**."
            ),
            "revision_notes": (
                "Write **Revision Notes** formatted as a final exam cheat sheet:\n"
                "1. **Core Exam Focus** blockquote.\n"
                "2. **Must-Know Concepts & Explanations**.\n"
                "3. **Self-Check Revision Checklist** (`- [ ] ...`)."
            ),
            "slide_comparison": (
                "Organize into: **1. Original Slide Content**, **2. Spoken Explanation**, and **3. Combined Study Notes**."
            ),
        }
        return type_prompts.get(note_type, "Create clear, well-structured study notes grounded in the transcript.")

    @staticmethod
    def _get_default_title(note_type: str, lecture_title: str) -> str:
        type_names = {
            "quick_summary": "Quick Summary",
            "short_notes": "Short Notes",
            "detailed_notes": "Detailed Notes",
            "topic_wise": "Topic-Wise Notes",
            "revision_notes": "Revision Notes",
            "slide_comparison": "Slide vs Speech Comparison",
        }
        return f"{type_names.get(note_type, 'Study Notes')} — {lecture_title}"

    @staticmethod
    def _clean_transcript_sentences(transcript_text: str) -> List[str]:
        """Splits transcript into clean, complete sentences while removing stutters and greeting fluff."""
        clean_text = re.sub(r"\s+", " ", transcript_text or "").strip()
        if not clean_text:
            return []

        # Remove consecutive repeated words (e.g. "the the")
        clean_text = re.sub(r"\b(\w+)\s+\1\b", r"\1", clean_text, flags=re.IGNORECASE)

        raw_sentences = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", clean_text) if len(s.strip()) > 6]
        if not raw_sentences:
            raw_sentences = [clean_text]

        greeting_re = re.compile(
            r"^(good\s+(morning|afternoon|evening)|hello\s+everyone|hi\s+(everyone|students|class)|welcome\s+to\s+today|thank\s+you\s+very\s+much)\b",
            re.IGNORECASE,
        )

        cleaned: List[str] = []
        seen_norm = set()
        for s in raw_sentences:
            s_stripped = re.sub(
                r"^(good\s+(morning|afternoon|evening)\s+(everyone|students|class)[,.\s]*|hello\s+everyone[,.\s]*|hi\s+everyone[,.\s]*)",
                "",
                s,
                flags=re.IGNORECASE,
            ).strip()
            if not s_stripped:
                continue
            if greeting_re.match(s_stripped) and len(s_stripped.split()) <= 8:
                continue
            if s_stripped[0].isascii() and s_stripped[0].isalpha():
                s_stripped = s_stripped[0].upper() + s_stripped[1:]
            if s_stripped[-1] not in ".!?।":
                s_stripped += "."
            norm = s_stripped.lower()
            if norm not in seen_norm:
                seen_norm.add(norm)
                cleaned.append(s_stripped)

        return cleaned or raw_sentences

    @staticmethod
    def _extract_key_terms_and_phrases(sentences: List[str], top_k: int = 8) -> List[str]:
        """
        Extracts the most important recurring terms and 2-word keyphrases
        directly from the uploaded transcript (supports English + multilingual words).
        """
        unigram_counts: Counter = Counter()
        bigram_counts: Counter = Counter()

        for s in sentences:
            tokens = [
                w.lower()
                for w in re.findall(r"[A-Za-z][A-Za-z0-9\-']{2,}", s)
            ]
            content_tokens = [w for w in tokens if w not in _STOP_WORDS and len(w) >= 3]
            unigram_counts.update(content_tokens)

            for i in range(len(tokens) - 1):
                w1, w2 = tokens[i], tokens[i + 1]
                if w1 not in _STOP_WORDS and w2 not in _STOP_WORDS and len(w1) >= 3 and len(w2) >= 3 and w1 != w2:
                    bigram_counts[f"{w1} {w2}"] += 1

        # Prefer meaningful repeated bigrams, then strong unigrams
        chosen: List[str] = []
        used_words = set()

        for phrase, freq in bigram_counts.most_common(20):
            if freq >= 2:
                words = phrase.split()
                if not any(w in used_words for w in words):
                    chosen.append(phrase.title())
                    used_words.update(words)
            if len(chosen) >= top_k // 2 + 1:
                break

        for word, freq in unigram_counts.most_common(40):
            if word in used_words:
                continue
            if freq >= 2 or len(chosen) < 3:
                chosen.append(word.title())
                used_words.add(word)
            if len(chosen) >= top_k:
                break

        return chosen

    @staticmethod
    def _score_sentences(sentences: List[str], key_terms: List[str]) -> List[Tuple[float, int, str]]:
        """
        Scores every sentence by information value: presence of transcript key terms,
        explanatory/definitional cues, and healthy sentence length (penalizing broken STT fragments).
        """
        key_terms_lower = [k.lower() for k in key_terms]
        explanatory_cues = (
            "is a ", "are ", "means ", "refers to", "defined as", "known as", "called ",
            "because ", "therefore", "however", "for example", "for instance", "such as",
            "works by", "causes ", "leads to", "helps ", "allows ", "requires ", "consists of",
            "difference between", "unlike ", "whereas ", "important", "essentially", "basically",
            "process", "system", "model", "principle", "effect", "theory", "method", "concept",
        )

        scored: List[Tuple[float, int, str]] = []
        for idx, s in enumerate(sentences):
            words = s.split()
            n_words = len(words)
            if n_words < 6:
                continue

            sl = s.lower()
            score = 0.0

            # Key term density
            term_hits = sum(1 for kt in key_terms_lower if kt in sl)
            score += term_hits * 2.0

            # Explanatory signal
            cue_hits = sum(1 for c in explanatory_cues if c in sl)
            score += min(cue_hits, 3) * 1.4

            # Prefer clear, complete sentences (10–38 words)
            if 10 <= n_words <= 38:
                score += 2.0
            elif 7 <= n_words <= 50:
                score += 1.0
            else:
                score -= 0.5

            # Penalize pure conversational fillers / rhetorical openers
            if re.match(r"^(you know|so yeah|alright|okay so|now let's|let me ask)", sl):
                score -= 0.8

            scored.append((score, idx, s))

        scored.sort(key=lambda x: (-x[0], x[1]))
        return scored

    @staticmethod
    def _extract_transcript_concepts(
        sentences: List[str],
        key_terms: List[str],
        scored_sentences: List[Tuple[float, int, str]],
        lecture_title: str,
    ) -> List[Tuple[str, str]]:
        """
        Pairs real key terms & explicit definitions extracted from THIS transcript
        with their clearest explanatory sentence from the transcript.
        """
        concepts: List[Tuple[str, str]] = []
        seen_terms = set()
        used_sentences = set()

        skip_terms = {
            "what", "why", "how", "when", "where", "who", "which", "it", "there", "this",
            "that", "they", "we", "you", "today", "good", "morning", "afternoon", "hello",
            "here", "let", "first", "next", "now", "also", "then", "yes", "no", "so",
        }

        # Pass 1: Explicit definitional sentences in transcript ("X is/means/refers to ...")
        for _, _, s in scored_sentences:
            if len(concepts) >= 6:
                break
            m = re.search(
                r"^([A-Za-z][A-Za-z0-9\s\-\+\/]{2,32}?)\s+(?:is|are|means|refers to|is defined as|is known as|represents)\s+(.{18,})",
                s,
                re.IGNORECASE,
            )
            if m:
                term_words = m.group(1).strip().split()
                while term_words and term_words[-1].lower() in _STOP_WORDS:
                    term_words.pop()
                while term_words and term_words[0].lower() in _STOP_WORDS:
                    term_words.pop(0)
                if not term_words:
                    continue
                term = " ".join(term_words).title()
                first_w = term_words[0].lower()
                if (
                    first_w not in skip_terms
                    and 1 <= len(term_words) <= 4
                    and len(term) >= 3
                    and term.lower() not in seen_terms
                ):
                    seen_terms.add(term.lower())
                    used_sentences.add(s)
                    concepts.append((term, s))

        # Pass 2: Pair top extracted key terms from this transcript with best explanatory sentence
        for kt in key_terms:
            if len(concepts) >= 6:
                break
            if kt.lower() in seen_terms:
                continue
            kt_l = kt.lower()
            best_sent = None
            for _, _, s in scored_sentences:
                if s in used_sentences:
                    continue
                if kt_l in s.lower() and len(s.split()) >= 8:
                    best_sent = s
                    break
            if best_sent:
                seen_terms.add(kt_l)
                used_sentences.add(best_sent)
                concepts.append((kt, best_sent))

        # Pass 3: If still fewer than 3 concepts (e.g. very short or purely Sinhala/Tamil transcript)
        if len(concepts) < 3:
            for idx, (_, _, s) in enumerate(scored_sentences, 1):
                if len(concepts) >= 4:
                    break
                if s in used_sentences:
                    continue
                used_sentences.add(s)
                concepts.append((f"Key Point {len(concepts) + 1}", s))

        if not concepts:
            fallback_sent = sentences[0] if sentences else f"Core concepts covered in {lecture_title}."
            concepts.append((lecture_title or "Lecture Overview", fallback_sent))

        return concepts

    @staticmethod
    def _extract_examples(sentences: List[str], max_items: int = 6) -> List[str]:
        cues = (
            "for example", "for instance", "such as", "imagine ", "suppose ",
            "consider ", "like when", "example of", "scenario", "if you ", "think about ",
        )
        found: List[str] = []
        for idx, s in enumerate(sentences):
            if len(s.split()) >= 8 and any(c in s.lower() for c in cues):
                # Include the immediate follow-up sentence when it completes the example
                combined = s
                if idx + 1 < len(sentences) and len(sentences[idx + 1].split()) >= 6 and len(combined) < 220:
                    combined = f"{s} {sentences[idx + 1]}"
                if combined not in found:
                    found.append(combined)
                if len(found) >= max_items:
                    break
        return found

    @staticmethod
    def _extract_mechanisms_and_contrasts(sentences: List[str], max_items: int = 6) -> List[str]:
        """Extracts cause-and-effect, how/why mechanisms, and comparison statements from the transcript."""
        cues = (
            "because ", "therefore", "consequently", "leads to", "causes ", "results in",
            "versus", " vs ", "compared to", "unlike ", "whereas ", "instead of", "difference between",
            "works by", "mechanism", "process of", "reason ", "impact", "limitation", "limit",
        )
        found: List[str] = []
        for idx, s in enumerate(sentences):
            if len(s.split()) >= 9 and any(c in s.lower() for c in cues):
                block = s
                if idx + 1 < len(sentences) and len(sentences[idx + 1].split()) >= 6 and len(block) < 200:
                    block = f"{s} {sentences[idx + 1]}"
                if block not in found:
                    found.append(block)
                if len(found) >= max_items:
                    break
        return found

    @staticmethod
    def _build_deep_detailed_notes(
        topic_title: str,
        domain: Dict[str, Any],
        sentences: List[str],
        scored: List[Tuple[float, int, str]],
        slide_lines: List[str],
        custom_section: str,
    ) -> str:
        """
        Builds genuinely deep, comprehensive study notes covering the ENTIRE transcript
        from start to finish with thematic walkthrough sections, multi-sentence explanations
        with surrounding context, mechanisms/comparisons, examples, and exam guidance.
        """
        key_terms: List[str] = domain.get("key_terms") or []
        concepts: List[Tuple[str, str]] = domain.get("definitions") or []

        # Map sentence -> original index for pulling surrounding context
        sent_to_idx = {s: i for i, s in enumerate(sentences)}

        def _with_context(sent: str, max_chars: int = 420) -> str:
            idx = sent_to_idx.get(sent)
            if idx is None:
                return sent
            parts = [sent]
            total = len(sent)
            # Add the next 1-2 sentences so explanations are complete and not cut off mid-thought
            for offset in (1, 2):
                if idx + offset < len(sentences):
                    nxt = sentences[idx + offset]
                    if len(nxt.split()) >= 5 and total + len(nxt) + 1 <= max_chars:
                        parts.append(nxt)
                        total += len(nxt) + 1
            return " ".join(parts)

        # 1. Introduction & Learning Objectives
        objectives = [
            f"- Understand the core role and meaning of **{term}** within **{topic_title}**."
            for term, _ in concepts[:5]
        ]
        if not objectives:
            objectives = [f"- Master the key concepts, mechanisms, and examples presented in **{topic_title}**."]

        # Build a richer multi-sentence overview (opening + middle + conclusion)
        overview_parts = [domain["summary"]]
        if len(sentences) >= 12:
            closing_pick = " ".join(s for s in sentences[-3:] if len(s.split()) >= 6)
            if closing_pick and closing_pick not in domain["summary"]:
                overview_parts.append(f"**Scope & Concluding Perspective:** {closing_pick}")

        intro_md = (
            f"## 1. Introduction & Lecture Overview\n"
            + "\n\n".join(overview_parts)
            + "\n\n### Learning Objectives\n"
            + "\n".join(objectives)
        )

        # 2. Complete Section-by-Section Deep Walkthrough (covers the ENTIRE lecture chronologically)
        walkthrough_sections: List[str] = []
        if sentences:
            total_s = len(sentences)
            if total_s >= 45:
                num_sections = 6
            elif total_s >= 24:
                num_sections = 5
            elif total_s >= 12:
                num_sections = 4
            elif total_s >= 6:
                num_sections = 3
            else:
                num_sections = 1

            chunk_size = max(1, (total_s + num_sections - 1) // num_sections)
            for sec_i in range(num_sections):
                start = sec_i * chunk_size
                end = min(total_s, (sec_i + 1) * chunk_size)
                chunk = sentences[start:end]
                if not chunk:
                    continue

                chunk_terms = NoteGenerator._extract_key_terms_and_phrases(chunk, top_k=4)
                sec_heading = " & ".join(chunk_terms[:2]) if chunk_terms else f"Lecture Part {sec_i + 1}"

                chunk_scored = NoteGenerator._score_sentences(chunk, chunk_terms or key_terms)
                # Build a cohesive deep narrative paragraph from the top chronological sentences in this section
                top_for_para = sorted(chunk_scored[:4], key=lambda x: x[1])
                if top_for_para:
                    narrative = " ".join(item[2] for item in top_for_para)
                else:
                    narrative = " ".join(chunk[:4])

                # Pick up to 4 additional distinct supporting bullet points from this section
                used_in_para = {item[2] for item in top_for_para}
                supporting_bullets = [
                    f"- {item[2]}"
                    for item in chunk_scored[4:10]
                    if item[2] not in used_in_para and len(item[2].split()) >= 7
                ][:4]
                if not supporting_bullets:
                    supporting_bullets = [
                        f"- {s}" for s in chunk if s not in used_in_para and len(s.split()) >= 7
                    ][:3]

                sec_lines = [
                    f"### 2.{sec_i + 1} {sec_heading}",
                    narrative,
                ]
                if supporting_bullets:
                    sec_lines.append("\n**Key Details & Explanations:**")
                    sec_lines.extend(supporting_bullets)
                if chunk_terms:
                    sec_lines.append(
                        "\n*Key Terms in This Section:* " + ", ".join(f"**{t}**" for t in chunk_terms)
                    )
                walkthrough_sections.append("\n".join(sec_lines))

        walkthrough_md = ""
        if walkthrough_sections:
            walkthrough_md = (
                "\n\n## 2. Comprehensive Section-by-Section Walkthrough\n\n"
                + "\n\n".join(walkthrough_sections)
            )

        # 3. Deep Concept Breakdown (with expanded multi-sentence context)
        concept_blocks: List[str] = []
        for idx, (term, primary_sent) in enumerate(concepts[:8], 1):
            expanded_main = _with_context(primary_sent, max_chars=420)
            related = [
                _with_context(s, max_chars=300)
                for _, _, s in scored
                if term.lower() in s.lower() and s != primary_sent and s not in expanded_main
            ][:2]

            lines = [
                f"### 3.{idx} {term}",
                f"**Detailed Explanation:** {expanded_main}",
            ]
            if related:
                lines.append("\n**Additional Context From Lecture:**")
                for rel in related:
                    lines.append(f"- {rel}")
            concept_blocks.append("\n".join(lines))

        concepts_md = (
            "\n\n## 3. In-Depth Concept Breakdown\n\n" + "\n\n".join(concept_blocks)
            if concept_blocks
            else ""
        )

        # 4. Key Mechanisms, Cause-and-Effect & Comparisons
        mechanisms = NoteGenerator._extract_mechanisms_and_contrasts(sentences, max_items=6)
        mechanisms_md = ""
        if mechanisms:
            mechanisms_md = (
                "\n\n## 4. Key Mechanisms, Cause-and-Effect & Contrasts\n"
                + "\n".join(f"- {m}" for m in mechanisms)
            )

        # 5. Practical Examples & Real-World Scenarios
        examples = NoteGenerator._extract_examples(sentences, max_items=6)
        examples_md = ""
        if examples:
            examples_md = (
                "\n\n## 5. Practical Examples & Real-World Scenarios\n"
                + "\n".join(f"- **Example {i}:** {ex}" for i, ex in enumerate(examples, 1))
            )

        # 6. Slide Highlights (if slides were uploaded)
        slide_md = ""
        if slide_lines:
            slide_md = (
                "\n\n## Key Points From Uploaded Slides\n"
                + "\n".join(f"- {l}" for l in slide_lines[:10])
            )

        # 7. Synthesis & Exam Strategy
        exam_lines = "\n".join(f"- **Study Strategy:** {tip}" for tip in domain["exam_tips"])
        checklist_terms = ", ".join(f"**{t}**" for t in (key_terms[:6] or [c[0] for c in concepts[:4]]))
        exam_md = (
            f"\n\n## Synthesis & Exam Preparation Strategy\n"
            f"> **Core Review Focus:** Make sure you can explain how {checklist_terms} connect together and support each point with examples.\n\n"
            f"{exam_lines}\n"
            f"- **Self-Test Tip:** Close these notes and try explaining each section above out loud, then test yourself in the **Practice Questions** tab."
        )

        custom_block = f"\n\n{custom_section.strip()}" if custom_section.strip() else ""
        return f"{intro_md}{custom_block}{walkthrough_md}{concepts_md}{mechanisms_md}{examples_md}{slide_md}{exam_md}".strip()

    @staticmethod
    def _get_domain_knowledge(transcript_text: str, lecture_title: str, subject: str) -> Dict[str, Any]:
        """
        Analyzes the ACTUAL transcript to extract real topics, definitions, examples,
        and takeaways — never overriding the recording with unrelated hardcoded templates.
        """
        sentences = NoteGenerator._clean_transcript_sentences(transcript_text)
        key_terms = NoteGenerator._extract_key_terms_and_phrases(sentences, top_k=8)
        scored = NoteGenerator._score_sentences(sentences, key_terms)
        concepts = NoteGenerator._extract_transcript_concepts(sentences, key_terms, scored, lecture_title)
        examples = NoteGenerator._extract_examples(sentences)

        # Preserve user's title unless it's clearly a 1-3 char or placeholder string
        topic_title = (lecture_title or "").strip()
        topic_subject = (subject or "").strip()
        placeholder_re = re.compile(r"^(a+|test|untitled|audio|lecture|recording|web|ccc+|demo|sample)$", re.IGNORECASE)
        if len(topic_title) <= 3 or placeholder_re.match(topic_title):
            if key_terms:
                topic_title = " & ".join(key_terms[:3])
            else:
                topic_title = lecture_title or "Lecture Study Notes"
        if not topic_subject or len(topic_subject) <= 3 or placeholder_re.match(topic_subject):
            topic_subject = "Lecture Notes"

        # Build executive summary from top diverse sentences ordered chronologically
        top_summary_items = sorted(scored[:4], key=lambda x: x[1])
        if top_summary_items:
            summary_body = " ".join(item[2] for item in top_summary_items[:3])
            key_theme_str = ", ".join(f"**{k}**" for k in key_terms[:5])
            summary = (
                f"This lecture on **{topic_title}** focuses on {key_theme_str}.\n\n{summary_body}"
                if key_theme_str
                else summary_body
            )
        elif sentences:
            summary = " ".join(sentences[:3])
        else:
            summary = f"Structured study notes for **{topic_title}**."

        # Select 5 distinct high-value takeaways spread across the transcript
        takeaways: List[str] = []
        if scored:
            bucket_size = max(1, len(sentences) // 5)
            for b in range(5):
                b_start = b * bucket_size
                b_end = len(sentences) if b == 4 else (b + 1) * bucket_size
                bucket_candidates = [item for item in scored if b_start <= item[1] < b_end]
                for _, _, sent in bucket_candidates:
                    if sent not in takeaways:
                        takeaways.append(sent)
                        break
        if len(takeaways) < 5:
            for _, _, sent in scored:
                if sent not in takeaways:
                    takeaways.append(sent)
                if len(takeaways) >= 5:
                    break
        if not takeaways:
            takeaways = sentences[:5] or [f"Review the core concepts of {topic_title}."]

        top_term_list = ", ".join(f"**{t}**" for t, _ in concepts[:4])
        exam_tips = [
            f"Focus on explaining key concepts from this lecture in your own words: {top_term_list}.",
            "Connect each main concept to the concrete examples and real-world scenarios discussed in the lecture.",
            "Test your understanding using the Practice Questions tab to reinforce active recall.",
        ]

        return {
            "topic": topic_title,
            "subject": topic_subject,
            "key_terms": key_terms,
            "sentences": sentences,
            "scored_sentences": scored,
            "summary": summary,
            "definitions": concepts,
            "examples": examples,
            "takeaways": takeaways,
            "exam_tips": exam_tips,
        }

    @staticmethod
    def _build_custom_focus_section(
        custom_instructions: Optional[str],
        sentences: List[str],
        slide_lines: List[str],
        domain: Dict[str, Any],
    ) -> str:
        if not custom_instructions or not custom_instructions.strip():
            return ""

        instr = custom_instructions.strip()
        instr_words = [
            w.lower()
            for w in re.findall(r"[^\s\.,!?;:\"'()]+", instr)
            if len(w) >= 3 and w.lower() not in _STOP_WORDS
        ]

        matched_sentences = [s for s in sentences if any(w in s.lower() for w in instr_words)][:5]
        matched_slides = [l for l in slide_lines if any(w in l.lower() for w in instr_words)][:3]

        lines = [
            f"## Custom Focus: {instr}",
            "> **Tailored Study Lens:** Highlighting details from this lecture aligned with your focus instruction.",
            "",
        ]
        for s in matched_sentences:
            lines.append(f"- {s}")
        for sl in matched_slides:
            lines.append(f"- **Slide Point:** {sl}")

        if len(lines) <= 3:
            for t, d in domain["definitions"][:3]:
                lines.append(f"- **{t}:** {d}")

        return "\n".join(lines) + "\n\n"

    @staticmethod
    def _synthesize_notes(
        note_type: str,
        lecture_title: str,
        subject: str,
        transcript_text: str,
        slide_text: str,
        custom_instructions: Optional[str] = None,
    ) -> Dict[str, str]:
        domain = NoteGenerator._get_domain_knowledge(transcript_text, lecture_title, subject)
        topic_title = domain["topic"]
        title = NoteGenerator._get_default_title(note_type, topic_title)

        sentences: List[str] = domain["sentences"]
        scored: List[Tuple[float, int, str]] = domain["scored_sentences"]
        slide_lines = [
            l.lstrip("-• ").strip()
            for l in (slide_text or "").splitlines()
            if len(l.strip()) > 8 and not l.strip().startswith("#")
        ]
        custom_section = NoteGenerator._build_custom_focus_section(
            custom_instructions, sentences, slide_lines, domain
        )

        # 1. QUICK SUMMARY
        if note_type == "quick_summary":
            def_bullets = "\n".join([f"- **{t}:** {d}" for t, d in domain["definitions"][:5]])
            takeaway_bullets = "\n".join([f"- {t}" for t in domain["takeaways"][:5]])
            lead_tip = domain["exam_tips"][0]

            content = f"""## Executive Overview
{domain["summary"]}

> **Exam Tip:** {lead_tip}

{custom_section}## Core Concepts at a Glance
{def_bullets}

## Key Takeaways
{takeaway_bullets}
"""

        # 2. SHORT NOTES
        elif note_type == "short_notes":
            def_bullets = "\n".join([f"- **{t}:** {d}" for t, d in domain["definitions"]])
            takeaway_bullets = "\n".join([f"- {t}" for t in domain["takeaways"]])
            example_section = ""
            if domain["examples"]:
                ex_bullets = "\n".join([f"- {ex}" for ex in domain["examples"][:3]])
                example_section = f"\n## Examples Mentioned\n{ex_bullets}\n"

            content = f"""## Essential Concepts
{def_bullets}

{custom_section}## High-Yield Revision Bullets
{takeaway_bullets}
{example_section}"""

        # 3. DETAILED NOTES — deep, full-lecture comprehensive study guide
        elif note_type == "detailed_notes":
            content = NoteGenerator._build_deep_detailed_notes(
                topic_title=topic_title,
                domain=domain,
                sentences=sentences,
                scored=scored,
                slide_lines=slide_lines,
                custom_section=custom_section,
            )

        # 4. TOPIC-WISE NOTES
        elif note_type == "topic_wise":
            modules = []
            for idx, (term, primary_sent) in enumerate(domain["definitions"][:6], 1):
                related = [
                    s for _, _, s in scored
                    if term.lower() in s.lower() and s != primary_sent
                ][:2]
                mod_lines = [
                    f"## Module {idx}: {term}",
                    f"- **Key Idea:** {primary_sent}",
                ]
                for rel in related:
                    mod_lines.append(f"- **Supporting Detail:** {rel}")
                mod_lines.append(f"- **Takeaway:** Understand how **{term}** connects to the broader lecture theme.")
                modules.append("\n".join(mod_lines) + "\n")

            content = f"""{custom_section}{chr(10).join(modules)}"""

        # 5. REVISION NOTES
        elif note_type == "revision_notes":
            lead_focus = domain["takeaways"][0] if domain["takeaways"] else topic_title
            def_bullets = "\n".join([f"- **{t}:** {d}" for t, d in domain["definitions"]])
            tip_bullets = "\n".join([f"- **Tip:** {tip}" for tip in domain["exam_tips"]])
            key_term_names = ", ".join([t for t, _ in domain["definitions"][:4]])

            content = f"""> **Core Exam Focus:** {lead_focus}

{custom_section}## 1. Must-Know Concepts & Explanations
{def_bullets}

## 2. High-Yield Revision Tips
{tip_bullets}

## 3. Final Review Checklist
- [ ] I can clearly explain **{key_term_names}** in my own words.
- [ ] I can recall the main examples discussed in **{topic_title}**.
- [ ] I have completed the **Practice Questions** for this lecture.
"""

        # 6. SLIDE VS SPEECH COMPARISON
        else:
            slide_block = (
                "\n".join([f"- {l}" for l in slide_lines[:6]])
                if slide_lines
                else "\n".join([f"- **{t}:** {d}" for t, d in domain["definitions"][:3]])
            )
            spoken_block = (
                "\n".join([f"- {t}" for t in domain["takeaways"][:5]])
                if domain["takeaways"]
                else "- Key spoken details captured in the transcript."
            )

            content = f"""## 1. Original Slide Content
{slide_block}

## 2. Spoken Explanation Highlights
{spoken_block}

## 3. Combined Study Summary
{domain["summary"]}
"""

        return {"title": title, "content": content.strip()}


note_generator = NoteGenerator()
