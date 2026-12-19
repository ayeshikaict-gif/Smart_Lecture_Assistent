import ast
import difflib
import operator
import os
import re
from typing import List, Dict, Any, Optional
from urllib.parse import quote
import httpx
from dotenv import dotenv_values
from app.config import settings


_SAFE_MATH_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}

_COMMON_TYPOS = {
    "wht": "what",
    "wat": "what",
    "waht": "what",
    "whts": "what is",
    "whats": "what is",
    "abt": "about",
    "abot": "about",
    "expln": "explain",
    "explan": "explain",
    "expalin": "explain",
    "summry": "summary",
    "sumary": "summary",
    "summery": "summary",
    "sumery": "summary",
    "sumry": "summary",
    "sumarize": "summarize",
    "summrize": "summarize",
    "summerize": "summarize",
    "cntent": "content",
    "contnt": "content",
    "lectur": "lecture",
    "lecutre": "lecture",
    "lectuer": "lecture",
    "leture": "lecture",
    "pls": "please",
    "plz": "please",
    "u": "you",
    "ur": "your",
    "r": "are",
    "dis": "this",
    "ths": "this",
    "tht": "that",
    "ans": "answer",
    "ansr": "answer",
    "qstn": "question",
    "ques": "question",
    "def": "define",
    "defn": "definition",
    "diff": "difference",
    "btwn": "between",
    "ex": "example",
    "exmple": "example",
    "imp": "important",
}

_STOP_WORDS = {
    "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
    "is", "are", "was", "were", "be", "been", "being", "am", "have", "has", "had",
    "do", "does", "did", "can", "could", "would", "should", "will", "shall",
    "the", "a", "an", "and", "or", "but", "for", "with", "from", "into", "about",
    "this", "that", "these", "those", "here", "there", "it", "its", "they", "them",
    "your", "you", "our", "we", "me", "my", "i", "in", "on", "at", "to", "of", "by",
    "explain", "tell", "give", "please", "mean", "means", "meaning", "simple", "simply",
    "english", "sinhala", "tamil", "translate", "topic", "concept", "lecture", "lesson",
    "content", "say", "said", "talk", "teach", "taught", "discuss", "discussed",
    "mention", "mentioned", "show", "write", "make", "answer", "question", "detail", "details",
    "sure", "really", "okay", "right", "wrong", "correct", "incorrect", "true", "false",
    "yes", "no", "not", "good", "bad", "nice", "fine", "check", "verify", "again", "more", "better", "clear",
}


class RAGChatService:
    """
    Simple AI Study Assistant service.
    Answers any student question directly and clearly without mentioning audio timestamps or recordings.
    Uses Google Gemini (primary), Groq, or OpenAI when configured, with a smart, typo-tolerant
    zero-key fallback for lecture transcript Q&A, math, translations, and verified general knowledge.
    """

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
    def _normalize_typos(text: str) -> str:
        """Expands common chat shorthand/typos like 'wht', 'abt', 'expln' for reliable intent matching."""
        def _repl(match: re.Match) -> str:
            w = match.group(0)
            return _COMMON_TYPOS.get(w.lower(), w)

        return re.sub(r"\b[A-Za-z]+\b", _repl, text or "")

    @staticmethod
    def _detect_script_lang(text: str) -> str:
        if not text:
            return "en"
        si_count = sum(1 for ch in text if 0x0D80 <= ord(ch) <= 0x0DFF)
        ta_count = sum(1 for ch in text if 0x0B80 <= ord(ch) <= 0x0BFF)
        if si_count >= 3 and si_count >= ta_count:
            return "si"
        if ta_count >= 3 and ta_count > si_count:
            return "ta"
        return "en"

    @staticmethod
    def _detect_requested_target_language(query: str) -> Optional[str]:
        ql = query.lower()
        if (
            any(k in ql for k in ["to sinhala", "in sinhala", "into sinhala", "sinhala translation", "sinhala meaning", "sinhalen"])
            or "සිංහල" in query
        ):
            return "si"
        if (
            any(k in ql for k in ["to tamil", "in tamil", "into tamil", "tamil translation", "tamil meaning"])
            or "தமிழ்" in query
            or "தமிழில்" in query
        ):
            return "ta"
        if any(k in ql for k in ["to english", "into english", "in english", "translate to english", "english translation", "english meaning"]):
            return "en"
        if "translate" in ql:
            return "en"
        return None

    @staticmethod
    def _translate_text(text: str, target_lang: str, source_lang: Optional[str] = None) -> str:
        clean = (text or "").strip()
        if not clean:
            return ""

        src = source_lang or RAGChatService._detect_script_lang(clean)
        if src == target_lang:
            return clean

        pieces: List[str] = []
        current = ""
        for sentence in re.split(r"(?<=[.!?।])\s+|\n+", clean):
            if len(current) + len(sentence) + 1 <= 420:
                current = (current + " " + sentence).strip()
            else:
                if current:
                    pieces.append(current)
                current = sentence[:420]
        if current:
            pieces.append(current)

        translated_parts: List[str] = []
        try:
            with httpx.Client(timeout=10.0) as client:
                for piece in pieces[:6]:
                    resp = client.get(
                        "https://api.mymemory.translated.net/get",
                        params={"q": piece, "langpair": f"{src}|{target_lang}"},
                    )
                    if resp.status_code == 200:
                        t = resp.json().get("responseData", {}).get("translatedText", "")
                        if t and "MYMEMORY WARNING" not in t.upper():
                            translated_parts.append(t.strip())
                            continue
                    translated_parts.append(piece)
        except Exception as e:
            print(f"[RAGChatService] Translation API warning: {e}")
            return clean

        return " ".join(translated_parts) if translated_parts else clean

    @staticmethod
    def _try_eval_math(query: str) -> Optional[str]:
        cleaned = query.strip().rstrip("?.!").strip()
        cleaned = re.sub(
            r"^(what\s+is|calculate|compute|solve|evaluate|find)\s+",
            "",
            cleaned,
            flags=re.IGNORECASE,
        ).strip()
        cleaned = cleaned.replace("×", "*").replace("÷", "/").replace("^", "**")

        if not cleaned or not re.fullmatch(r"[\d\s\+\-\*\/\%\.\(\)]+", cleaned):
            return None
        if not re.search(r"[\+\-\*\/\%]", cleaned):
            return None

        def _eval_node(node: ast.AST) -> float:
            if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
                return float(node.value)
            if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_MATH_OPS:
                left = _eval_node(node.left)
                right = _eval_node(node.right)
                if isinstance(node.op, ast.Pow) and abs(right) > 100:
                    raise ValueError("Exponent too large")
                return _SAFE_MATH_OPS[type(node.op)](left, right)
            if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_MATH_OPS:
                return _SAFE_MATH_OPS[type(node.op)](_eval_node(node.operand))
            raise ValueError("Unsupported expression")

        try:
            tree = ast.parse(cleaned, mode="eval")
            result = _eval_node(tree.body)
            formatted = str(int(result)) if result.is_integer() else f"{result:.6f}".rstrip("0").rstrip(".")
            return f"**Answer:** `{cleaned} = {formatted}`"
        except Exception:
            return None

    @staticmethod
    def _build_plain_context(
        lecture_title: str = "",
        subject: str = "",
        segments: Optional[List[Dict[str, Any]]] = None,
        slide_pages: Optional[List[Dict[str, Any]]] = None,
    ) -> str:
        """Builds clean plain-text reference context with zero timestamps or audio references."""
        parts: List[str] = []
        if lecture_title:
            header = f"Topic: {lecture_title}" + (f" ({subject})" if subject else "")
            parts.append(header)

        if slide_pages:
            slide_texts = []
            for p in slide_pages[:8]:
                title = (p.get("title") or "").strip()
                text = (p.get("text") or "").strip()
                if title or text:
                    slide_texts.append(f"{title}: {text}" if title and text else (title or text))
            if slide_texts:
                parts.append("\n".join(slide_texts)[:3500])

        if segments:
            spoken = " ".join((s.get("text") or "").strip() for s in segments if (s.get("text") or "").strip())
            if spoken:
                parts.append(spoken[:12000])

        return "\n\n".join(parts).strip()

    @staticmethod
    def _call_llm_provider(
        query: str,
        plain_context: str = "",
        chat_history: Optional[List[Dict[str, str]]] = None,
        target_lang: Optional[str] = None,
    ) -> Optional[str]:
        """
        Calls a configured LLM provider in priority order:
        1. Google Gemini (GEMINI_API_KEY)
        2. Groq Llama (GROQ_API_KEY)
        3. OpenAI GPT (OPENAI_API_KEY)
        """
        lang_names = {"en": "English", "si": "Sinhala (සිංහල)", "ta": "Tamil (தமிழ்)"}
        lang_rule = (
            f"- Write your answer clearly in {lang_names[target_lang]}."
            if target_lang in lang_names
            else "- Reply in the same language as the student's question (English, Sinhala, Tamil, etc.)."
        )

        system_prompt = (
            "You are a friendly, clear, and helpful AI Study Assistant for students.\n"
            "Rules:\n"
            "- Answer ANY question the student asks directly, accurately, and simply.\n"
            "- Keep explanations easy to understand, using clean Markdown (short paragraphs, bullet points, or bold key terms when helpful).\n"
            "- NEVER mention audio timestamps, recording times, audio files, transcripts, or slide numbers.\n"
            "- Just give a direct, simple answer to the question.\n"
            f"{lang_rule}"
        )

        if plain_context:
            system_prompt += (
                "\n\nLecture study context (use this when the student asks about the lecture, what is covered here, or its topics; "
                "you can also freely answer any general study question outside this context):\n"
                f"{plain_context[:12000]}"
            )

        recent_history = (chat_history or [])[-6:]

        # 1. Google Gemini API (Primary)
        gemini_key = RAGChatService._get_api_key("GEMINI_API_KEY")
        if gemini_key:
            preferred_model = RAGChatService._get_api_key("GEMINI_MODEL")
            candidate_models = [
                m for m in (preferred_model, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-flash-latest")
                if m
            ]
            seen = set()
            models_to_try = [m for m in candidate_models if not (m in seen or seen.add(m))]

            contents = []
            for h in recent_history:
                role = "model" if h.get("role") == "assistant" else "user"
                text = (h.get("content") or "").strip()
                if text:
                    contents.append({"role": role, "parts": [{"text": text[:1500]}]})
            contents.append({"role": "user", "parts": [{"text": query}]})

            payload = {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": contents,
                "generationConfig": {"temperature": 0.4},
            }

            for model_name in models_to_try:
                try:
                    url = (
                        f"https://generativelanguage.googleapis.com/v1beta/models/"
                        f"{model_name}:generateContent?key={gemini_key}"
                    )
                    with httpx.Client(timeout=45.0) as client:
                        resp = client.post(url, json=payload)
                        if resp.status_code == 200:
                            candidates = resp.json().get("candidates", [])
                            if candidates:
                                parts = candidates[0].get("content", {}).get("parts", [])
                                text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
                                if text:
                                    return text
                        else:
                            print(f"[RAGChatService] Gemini ({model_name}) HTTP {resp.status_code}: {resp.text[:200]}")
                except Exception as e:
                    print(f"[RAGChatService] Gemini ({model_name}) failed: {e}")

        # 2. Groq API
        groq_key = RAGChatService._get_api_key("GROQ_API_KEY")
        if groq_key:
            try:
                headers = {"Authorization": f"Bearer {groq_key}"}
                messages = [{"role": "system", "content": system_prompt}]
                for h in recent_history:
                    messages.append({"role": h.get("role", "user"), "content": (h.get("content") or "")[:1500]})
                messages.append({"role": "user", "content": query})

                with httpx.Client(timeout=45.0) as client:
                    resp = client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers=headers,
                        json={"model": "llama-3.3-70b-versatile", "messages": messages, "temperature": 0.4},
                    )
                    if resp.status_code == 200:
                        text = resp.json()["choices"][0]["message"]["content"].strip()
                        if text:
                            return text
            except Exception as e:
                print(f"[RAGChatService] Groq failed: {e}")

        # 3. OpenAI API
        openai_key = RAGChatService._get_api_key("OPENAI_API_KEY")
        if openai_key:
            try:
                import openai
                client = openai.OpenAI(api_key=openai_key)
                messages = [{"role": "system", "content": system_prompt}]
                for h in recent_history:
                    messages.append({"role": h.get("role", "user"), "content": (h.get("content") or "")[:1500]})
                messages.append({"role": "user", "content": query})

                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=messages,
                    temperature=0.4,
                )
                text = (response.choices[0].message.content or "").strip()
                if text:
                    return text
            except Exception as e:
                print(f"[RAGChatService] OpenAI failed: {e}")

        return None

    @staticmethod
    def _extract_topic_query(query: str) -> str:
        q = query.strip().rstrip("?.!").strip()
        patterns = [
            r"^(can you |could you |please )?(explain|define|describe|tell me about|summarize|summarise|what is|what are|what was|what were|who is|who was|how does|how do|why is|why do|meaning of|give me an overview of|help me understand)\s+",
            r"^(a |an |the )",
        ]
        for pat in patterns:
            q = re.sub(pat, "", q, flags=re.IGNORECASE).strip()
        q = re.sub(
            r"\s+(in simple terms|simply|in simple english|with an example|for beginners|step by step|briefly|in short)$",
            "",
            q,
            flags=re.IGNORECASE,
        ).strip()
        return q or query.strip()

    @staticmethod
    def _is_relevant_knowledge_hit(topic: str, title: str, extract: str) -> bool:
        """Prevents returning unrelated Wikipedia articles (e.g. 'The Nose' for 'content here')."""
        topic_words = [
            w.lower() for w in re.findall(r"[A-Za-z0-9]+", topic)
            if len(w) >= 3 and w.lower() not in _STOP_WORDS
        ]
        if not topic_words:
            return False

        title_l = (title or "").lower()
        extract_l = (extract or "").lower()[:500]
        combined = f"{title_l} {extract_l}"

        # Direct word match in title or opening extract
        title_hits = sum(1 for w in topic_words if w in title_l)
        body_hits = sum(1 for w in topic_words if w in combined)
        if title_hits >= 1:
            return True
        if body_hits >= max(1, (len(topic_words) + 1) // 2):
            return True

        # Fuzzy match against title words (handles mild typos like 'photosyntesis' -> 'Photosynthesis')
        title_tokens = [w for w in re.findall(r"[A-Za-z0-9]+", title_l) if len(w) >= 3]
        for tw in topic_words:
            if difflib.get_close_matches(tw, title_tokens, n=1, cutoff=0.72):
                return True

        return False

    @staticmethod
    def _lookup_general_knowledge(query: str) -> Optional[str]:
        """
        Zero-key fallback using Wikipedia Search + REST Summary API and DuckDuckGo Instant Answers,
        strictly verified for relevance so unrelated articles are never returned.
        """
        topic = RAGChatService._extract_topic_query(query)
        meaningful_words = [
            w for w in re.findall(r"[A-Za-z0-9]+", topic.lower())
            if len(w) >= 3 and w not in _STOP_WORDS
        ]
        if not meaningful_words:
            return None

        headers = {
            "User-Agent": "SmartLectureAssistant/1.0 (https://github.com/smart-lecture-assistant; study-assistant@example.com) httpx/0.28"
        }
        try:
            with httpx.Client(timeout=10.0, headers=headers, follow_redirects=True) as client:
                # 1. Wikipedia Search + REST Summary
                search_resp = client.get(
                    "https://en.wikipedia.org/w/api.php",
                    params={
                        "action": "query",
                        "list": "search",
                        "srsearch": topic,
                        "format": "json",
                        "srlimit": 3,
                    },
                )
                if search_resp.status_code == 200:
                    results = search_resp.json().get("query", {}).get("search", [])
                    for hit in results:
                        title_raw = hit.get("title", "")
                        if not title_raw:
                            continue
                        encoded_title = quote(title_raw.replace(" ", "_"), safe="")
                        summary_resp = client.get(
                            f"https://en.wikipedia.org/api/rest_v1/page/summary/{encoded_title}"
                        )
                        if summary_resp.status_code == 200:
                            data = summary_resp.json()
                            extract = (data.get("extract") or "").strip()
                            title = (data.get("title") or title_raw).strip()
                            if (
                                extract
                                and data.get("type") != "disambiguation"
                                and RAGChatService._is_relevant_knowledge_hit(topic, title, extract)
                            ):
                                return f"**{title}**\n\n{extract}"

                # 2. DuckDuckGo Instant Answer fallback
                ddg_resp = client.get(
                    "https://api.duckduckgo.com/",
                    params={"q": topic, "format": "json", "no_html": "1", "skip_disambig": "1"},
                )
                if ddg_resp.status_code == 200:
                    ddg_data = ddg_resp.json()
                    abstract = (ddg_data.get("AbstractText") or "").strip()
                    heading = (ddg_data.get("Heading") or "").strip()
                    if abstract and RAGChatService._is_relevant_knowledge_hit(topic, heading, abstract):
                        return f"**{heading}**\n\n{abstract}" if heading else abstract
        except Exception as e:
            print(f"[RAGChatService] Knowledge lookup warning: {e}")

        return None

    @staticmethod
    def _search_lecture_text(
        query: str,
        segments: Optional[List[Dict[str, Any]]],
        slide_pages: Optional[List[Dict[str, Any]]],
        lecture_title: str = "",
        subject: str = "",
    ) -> Optional[str]:
        """
        Answers lecture questions directly from the actual transcript & slides
        with typo tolerance, zero timestamps, and zero audio/recording mentions.
        """
        if not segments and not slide_pages:
            return None

        from app.services.note_generator import NoteGenerator

        full_transcript = " ".join((s.get("text") or "").strip() for s in (segments or []) if (s.get("text") or "").strip())
        slide_text_all = " ".join(
            f"{p.get('title', '')} {p.get('text', '')}".strip()
            for p in (slide_pages or [])
        )
        combined_source = f"{full_transcript} {slide_text_all}".strip()
        sentences = NoteGenerator._clean_transcript_sentences(full_transcript)
        lower_q = query.lower()

        # Extract meaningful non-stop words
        words = [
            w.lower() for w in re.findall(r"[^\s\.,!?;:\"'()\[\]{}]+", query)
            if len(w) >= 3 and w.lower() not in _STOP_WORDS
        ]

        # Fuzzy-match query tokens against study intent words so typos like "summery", "explin", "exmples" still match
        all_tokens = [w.lower() for w in re.findall(r"[A-Za-z]{4,}", lower_q)]
        overview_intent_vocab = [
            "summary", "summarize", "summarise", "overview", "recap", "brief",
            "explain", "explanation", "concepts", "points", "notes", "content",
            "highlights", "takeaways", "important", "revision", "outline", "about",
        ]
        example_intent_vocab = ["example", "examples", "scenario", "application", "applications"]

        has_fuzzy_example = any(
            difflib.get_close_matches(tok, example_intent_vocab, n=1, cutoff=0.78)
            for tok in all_tokens
        )
        has_fuzzy_overview = any(
            difflib.get_close_matches(tok, overview_intent_vocab, n=1, cutoff=0.78)
            for tok in all_tokens
        )

        # Detect broad "what is this about / summary / explain / examples" intents
        is_example = has_fuzzy_example or any(
            k in lower_q for k in ["example", "real-world", "real world", "scenario", "application"]
        )
        refers_to_lecture = any(
            k in lower_q for k in [
                "lecture", "lesson", "class", "this", "that", "here", "topic", "notes", "content", "session",
            ]
        )
        is_overview_intent = (
            not words  # e.g., "what is content here", "explain this", "tell me about this", "what is here"
            or (has_fuzzy_overview and (refers_to_lecture or len(words) <= 2))
            or any(k in lower_q for k in [
                "summarize", "summary", "summarise", "overview", "main point", "main idea",
                "main concept", "core concept", "key point", "recap", "brief",
                "content here", "what is here", "what is this", "what is covered",
                "what was taught", "explain this", "tell me about this", "about this",
                "remember for an exam", "exam", "important point", "all points",
            ])
        )

        if is_example or is_overview_intent:
            domain = NoteGenerator._get_domain_knowledge(combined_source, lecture_title, subject)
            if is_example and domain.get("examples"):
                lines = [f"- {ex}" for ex in domain["examples"][:4]]
                return "**Examples covered:**\n\n" + "\n".join(lines)

            parts: List[str] = []
            if domain.get("summary"):
                parts.append(domain["summary"])
            if domain.get("definitions"):
                concept_lines = [f"- **{term}:** {desc}" for term, desc in domain["definitions"][:5]]
                parts.append("**Main Concepts Covered:**\n" + "\n".join(concept_lines))
            elif domain.get("takeaways"):
                parts.append("**Key Points:**\n" + "\n".join(f"- {t}" for t in domain["takeaways"][:5]))
            if parts:
                return "\n\n".join(parts)

        if not words:
            return None

        def _stem(w: str) -> str:
            if not w.isascii():
                return w
            for suf in ("ing", "tion", "ment", "ness", "ies", "es", "ed", "s"):
                if len(w) > len(suf) + 3 and w.endswith(suf):
                    return w[:-len(suf)]
            return w

        # Expand query words with fuzzy matches against the transcript vocabulary (handles typos!)
        vocab = list({w.lower() for w in re.findall(r"[A-Za-z]{4,}", combined_source)})
        expanded_terms: List[List[str]] = []
        for w in words:
            variants = {w, _stem(w)}
            if w.isascii() and len(w) >= 4 and vocab:
                for close in difflib.get_close_matches(w, vocab, n=2, cutoff=0.78):
                    variants.add(close)
            expanded_terms.append(list(variants))

        scored: List[tuple] = []
        for p in slide_pages or []:
            text = (p.get("text") or "").strip()
            title = (p.get("title") or "").strip()
            combined = f"{title} {text}".lower()
            hits = sum(1 for group in expanded_terms if any(v in combined for v in group))
            if hits > 0 and (text or title):
                scored.append((hits / len(expanded_terms), f"**{title}:** {text}" if title and text else (text or title)))

        for s in sentences:
            if len(s.split()) < 6:
                continue
            sl = s.lower()
            hits = sum(1 for group in expanded_terms if any(v in sl for v in group))
            if hits > 0:
                score = hits / len(expanded_terms)
                scored.append((score, s))

        scored.sort(key=lambda x: x[0], reverse=True)
        if scored and scored[0][0] >= 0.30:
            top_texts: List[str] = []
            for _, txt in scored:
                if txt not in top_texts:
                    top_texts.append(txt)
                if len(top_texts) >= 3:
                    break
            return "\n\n".join(top_texts)

        # If the student explicitly asked about this lecture/lesson, return its key summary rather than failing
        if refers_to_lecture:
            domain = NoteGenerator._get_domain_knowledge(combined_source, lecture_title, subject)
            parts: List[str] = []
            if domain.get("summary"):
                parts.append(domain["summary"])
            if domain.get("definitions"):
                parts.append(
                    "**Main Concepts Covered:**\n"
                    + "\n".join(f"- **{term}:** {desc}" for term, desc in domain["definitions"][:5])
                )
            if parts:
                return "\n\n".join(parts)

        return None

    @staticmethod
    def answer_query(
        query: str,
        lecture_title: str = "",
        subject: str = "",
        segments: Optional[List[Dict[str, Any]]] = None,
        slide_pages: Optional[List[Dict[str, Any]]] = None,
        chat_history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """
        Answers any student question simply and directly.
        Never includes audio timestamps, recording references, or source citation badges.
        """
        raw_q = (query or "").strip()
        if not raw_q:
            return {"answer": "Please type a question and I will be happy to answer it.", "citations": []}

        clean_q = RAGChatService._normalize_typos(raw_q)
        lower_q = clean_q.lower()

        target_lang = RAGChatService._detect_requested_target_language(clean_q)
        plain_context = RAGChatService._build_plain_context(
            lecture_title=lecture_title,
            subject=subject,
            segments=segments,
            slide_pages=slide_pages,
        )

        # 1. Primary: Call Gemini (or Groq / OpenAI) for full AI answers to any question
        llm_answer = RAGChatService._call_llm_provider(
            query=raw_q,
            plain_context=plain_context,
            chat_history=chat_history,
            target_lang=target_lang,
        )
        if llm_answer:
            return {"answer": llm_answer, "citations": []}

        # 2. Zero-key simple fallback when no API key is configured yet
        if re.fullmatch(r"(hi|hello|hey|good morning|good afternoon|good evening|help|thanks|thank you)[!.\s]*", lower_q):
            return {
                "answer": "Hello! Ask me any study question and I'll give you a clear, simple answer.",
                "citations": [],
            }

        if re.fullmatch(r"(are you sure|really|is that right|is that true|is that correct|wrong|not correct|incorrect|try again|ok|okay|yes|no)[?!.\s]*", lower_q):
            return {
                "answer": "Please ask a specific question or name the topic you want explained, and I will give you a clear answer.",
                "citations": [],
            }

        math_ans = RAGChatService._try_eval_math(clean_q)
        if math_ans:
            return {"answer": math_ans, "citations": []}

        # Direct translation request
        if target_lang and any(k in lower_q for k in ["translate", "meaning in", "in sinhala", "in tamil", "to sinhala", "to tamil", "to english"]):
            text_to_translate = re.sub(
                r"(please\s+)?translate\s+|(to|into|in)\s+(sinhala|tamil|english)\b",
                "",
                clean_q,
                flags=re.IGNORECASE,
            ).strip(" :\"'")
            if text_to_translate and len(text_to_translate) > 2 and text_to_translate.lower() not in ("this", "this lecture", "the lecture", "it", "content", "content here"):
                translated = RAGChatService._translate_text(text_to_translate, target_lang)
                if translated:
                    return {"answer": translated, "citations": []}
            elif plain_context:
                translated = RAGChatService._translate_text(plain_context[:1000], target_lang)
                if translated:
                    return {"answer": translated, "citations": []}

        # Lecture-specific Q&A (typo-tolerant, zero timestamps/recordings)
        lecture_ans = RAGChatService._search_lecture_text(
            clean_q, segments, slide_pages, lecture_title=lecture_title, subject=subject
        )
        if lecture_ans:
            if target_lang:
                lecture_ans = RAGChatService._translate_text(lecture_ans, target_lang)
            return {"answer": lecture_ans, "citations": []}

        # Verified general knowledge lookup for any study question
        query_for_lookup = clean_q
        src_lang = RAGChatService._detect_script_lang(clean_q)
        if src_lang != "en":
            query_for_lookup = RAGChatService._translate_text(clean_q, "en", source_lang=src_lang)

        wiki_ans = RAGChatService._lookup_general_knowledge(query_for_lookup)
        if wiki_ans:
            if target_lang and target_lang != "en":
                wiki_ans = RAGChatService._translate_text(wiki_ans, target_lang, source_lang="en")
            elif src_lang != "en" and not target_lang:
                wiki_ans = RAGChatService._translate_text(wiki_ans, src_lang, source_lang="en")
            return {"answer": wiki_ans, "citations": []}

        return {
            "answer": (
                "I couldn't find a direct answer for that phrasing. Try naming the exact topic or concept "
                "(for example: *\"Explain photosynthesis\"* or *\"Summarize this lecture\"*)."
            ),
            "citations": [],
        }


rag_chat_service = RAGChatService()
