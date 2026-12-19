import json
import os
import re
from typing import List, Dict, Any, Optional
import httpx
from dotenv import dotenv_values
from app.config import settings
from app.services.note_generator import NoteGenerator


class QuestionGenerator:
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
    def _parse_json_questions(raw_text: str, question_type: str, difficulty: str, count: int) -> Optional[List[Dict[str, Any]]]:
        raw = (raw_text or "").strip()
        raw = re.sub(r"^```json\s*", "", raw, flags=re.IGNORECASE)
        raw = re.sub(r"^```\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        # Extract JSON array if surrounded by extra text
        match = re.search(r"\[.*\]", raw, flags=re.DOTALL)
        if match:
            raw = match.group(0)
        try:
            parsed = json.loads(raw)
            if not isinstance(parsed, list) or not parsed:
                return None
            cleaned: List[Dict[str, Any]] = []
            for q in parsed[:count]:
                if not isinstance(q, dict) or not q.get("question") or not q.get("correct_answer"):
                    continue
                opts = q.get("options")
                if question_type in ("short_answer", "long_answer"):
                    opts = None
                elif question_type == "true_false" and not opts:
                    opts = ["True", "False"]
                cleaned.append({
                    "question": str(q["question"]).strip(),
                    "options": opts,
                    "correct_answer": str(q["correct_answer"]).strip(),
                    "explanation": str(q.get("explanation") or "").strip(),
                    "question_type": question_type,
                    "difficulty": difficulty,
                })
            return cleaned if cleaned else None
        except Exception:
            return None

    @staticmethod
    def generate_questions(
        lecture_title: str,
        subject: str,
        transcript_text: str,
        slide_text: str = "",
        question_type: str = "multiple_choice",
        count: int = 5,
        difficulty: str = "medium",
    ) -> List[Dict[str, Any]]:
        """
        Generates practice questions (multiple_choice, short_answer, long_answer, true_false)
        grounded strictly in the uploaded lecture's actual transcript and slides.

        Provider priority:
        1. Google Gemini (GEMINI_API_KEY)
        2. Groq Llama (GROQ_API_KEY)
        3. OpenAI GPT (OPENAI_API_KEY)
        4. Transcript-Grounded Question Synthesizer (100% derived from actual transcript)
        """
        type_instruction = {
            "multiple_choice": (
                "Generate Multiple Choice Questions. For each question, provide 4 distinct, plausible options "
                "labeled 'A) ...', 'B) ...', 'C) ...', 'D) ...', specify the exact matching correct_answer string, "
                "and include a clear explanation grounded in the transcript."
            ),
            "short_answer": (
                "Generate concise Short-Answer questions (1-3 sentence answers) testing key concepts from the transcript. "
                "Set options to null, provide a clear model correct_answer, and a short explanation."
            ),
            "long_answer": (
                "Generate analytical Long-Answer / Essay questions requiring explanation or examples from the transcript. "
                "Set options to null, provide a structured model correct_answer, and a short explanation."
            ),
            "true_false": (
                "Generate True/False questions testing real claims and distinctions from the transcript. "
                "Set options to [\"True\", \"False\"], correct_answer to \"True\" or \"False\", and explain why."
            ),
        }.get(question_type, "Generate multiple choice questions.")

        clean_slides = NoteGenerator._normalize_slide_text(slide_text)
        source_material = (transcript_text or "")[:14000]
        if clean_slides:
            source_material += f"\n\n--- Slide Content ---\n{clean_slides[:4000]}"

        system_prompt = (
            "You are a university professor creating exam practice questions strictly from the provided lecture transcript.\n"
            "Rules:\n"
            "- Every question, option, and answer MUST come directly from the provided lecture transcript/slides.\n"
            "- Silently clean up minor speech-to-text errors so questions read clearly and professionally.\n"
            "- NEVER invent unrelated topics not present in the transcript.\n"
            "- Output strictly valid JSON array only (no markdown prose outside the JSON)."
        )

        user_prompt = (
            f"Lecture Title: {lecture_title}\n"
            f"Subject: {subject}\n"
            f"Difficulty: {difficulty.capitalize()}\n"
            f"Question Count: {count}\n"
            f"Type: {type_instruction}\n\n"
            f"Lecture Transcript & Slides:\n{source_material}\n\n"
            f"Return ONLY a JSON array of exactly {count} objects with keys: "
            f"\"question\", \"options\" (array or null), \"correct_answer\", \"explanation\"."
        )

        # 1. Google Gemini
        gemini_key = QuestionGenerator._get_api_key("GEMINI_API_KEY")
        if gemini_key:
            preferred = QuestionGenerator._get_api_key("GEMINI_MODEL")
            models = [m for m in (preferred, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-flash-latest") if m]
            seen = set()
            models = [m for m in models if not (m in seen or seen.add(m))]

            payload = {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {"temperature": 0.3},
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
                                raw = "".join(p.get("text", "") for p in parts if not p.get("thought"))
                                parsed = QuestionGenerator._parse_json_questions(raw, question_type, difficulty, count)
                                if parsed:
                                    return parsed
                except Exception as e:
                    print(f"[QuestionGenerator] Gemini ({model_name}) error: {e}")

        # 2. Groq
        groq_key = QuestionGenerator._get_api_key("GROQ_API_KEY")
        if groq_key:
            try:
                headers = {"Authorization": f"Bearer {groq_key}"}
                with httpx.Client(timeout=60.0) as client:
                    resp = client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers=headers,
                        json={
                            "model": "llama-3.3-70b-versatile",
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.3,
                        },
                    )
                    if resp.status_code == 200:
                        raw = resp.json()["choices"][0]["message"]["content"]
                        parsed = QuestionGenerator._parse_json_questions(raw, question_type, difficulty, count)
                        if parsed:
                            return parsed
            except Exception as e:
                print(f"[QuestionGenerator] Groq error: {e}")

        # 3. OpenAI
        openai_key = QuestionGenerator._get_api_key("OPENAI_API_KEY")
        if openai_key:
            try:
                import openai
                client = openai.OpenAI(api_key=openai_key)
                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.3,
                )
                raw = response.choices[0].message.content or ""
                parsed = QuestionGenerator._parse_json_questions(raw, question_type, difficulty, count)
                if parsed:
                    return parsed
            except Exception as e:
                print(f"[QuestionGenerator] OpenAI error: {e}")

        # 4. 100% Transcript-Grounded Question Synthesizer (Zero-key default)
        return QuestionGenerator._synthesize_from_transcript(
            lecture_title=lecture_title,
            subject=subject,
            transcript_text=transcript_text,
            slide_text=clean_slides,
            question_type=question_type,
            count=count,
            difficulty=difficulty,
        )

    @staticmethod
    def _shorten(text: str, max_len: int = 180) -> str:
        t = re.sub(r"\s+", " ", (text or "")).strip()
        if len(t) <= max_len:
            return t
        cut = t[:max_len].rsplit(" ", 1)[0]
        return cut.rstrip(",;:") + "..."

    @staticmethod
    def _negate_statement(sentence: str) -> str:
        """Creates a clean false version of a factual transcript statement for True/False questions."""
        replacements = [
            (r"\bis\b", "is not"),
            (r"\bare\b", "are not"),
            (r"\bcan\b", "cannot"),
            (r"\bwill\b", "will not"),
            (r"\bhelps\b", "prevents"),
            (r"\ballows\b", "prevents"),
            (r"\bincreases\b", "decreases"),
            (r"\breduces\b", "increases"),
            (r"\bimprove\b", "worsen"),
            (r"\bimproves\b", "worsens"),
            (r"\bmost\b", "almost none of"),
            (r"\balways\b", "never"),
        ]
        for pat, repl in replacements:
            if re.search(pat, sentence):
                # Avoid double-negation
                if re.search(r"\b(not|never|cannot|no)\b", sentence, re.IGNORECASE):
                    break
                return re.sub(pat, repl, sentence, count=1)
        return f"The lecture claims that the opposite is true: {sentence[0].lower() + sentence[1:]}" if len(sentence) > 1 else sentence

    @staticmethod
    def _synthesize_from_transcript(
        lecture_title: str,
        subject: str,
        transcript_text: str,
        slide_text: str,
        question_type: str,
        count: int,
        difficulty: str,
    ) -> List[Dict[str, Any]]:
        combined_text = (transcript_text or "").strip()
        if slide_text and len(combined_text) < 200:
            combined_text = f"{combined_text}\n{slide_text}".strip()

        domain = NoteGenerator._get_domain_knowledge(combined_text, lecture_title, subject)
        topic_title = domain["topic"]
        concepts = domain["definitions"]  # List[(term, explanatory_sentence)]
        key_terms = domain["key_terms"]
        scored = domain["scored_sentences"]
        examples = domain["examples"]

        # Gather a clean pool of distinct, well-formed sentences from the transcript
        good_sentences: List[str] = []
        for _, _, s in scored:
            if 8 <= len(s.split()) <= 45 and s not in good_sentences:
                good_sentences.append(s)
        if not good_sentences:
            good_sentences = [s for s in domain["sentences"] if len(s.split()) >= 5][:10]

        pool: List[Dict[str, Any]] = []
        letters = ["A", "B", "C", "D"]

        # -----------------------------------------------------------------
        # 1. MULTIPLE CHOICE QUESTIONS (grounded in actual transcript)
        # -----------------------------------------------------------------
        if question_type == "multiple_choice":
            # Build (term, factual_explanation) pairs from concepts + remaining strong sentences
            qa_items = list(concepts)
            used_sents = {s for _, s in qa_items}
            for s in good_sentences:
                if len(qa_items) >= max(count + 2, 8):
                    break
                if s not in used_sents:
                    # Find a key term appearing in this sentence, or use topic_title
                    matched_term = next((kt for kt in key_terms if kt.lower() in s.lower()), topic_title)
                    qa_items.append((matched_term, s))
                    used_sents.add(s)

            # Pool of alternate sentences to serve as plausible distractors
            all_statements = [QuestionGenerator._shorten(s, 155) for _, s in qa_items]
            fallback_distractors = [
                f"It is completely unrelated to {topic_title} and plays no role in this topic.",
                "It eliminates all limitations automatically without any trade-offs or design effort.",
                "It applies only to hardware manufacturing rather than the concepts discussed in this session.",
                "It requires ignoring user behavior and removing all structured processes.",
            ]

            for idx, (term, fact_sent) in enumerate(qa_items[:count]):
                correct_text = QuestionGenerator._shorten(fact_sent, 155)

                # Choose 3 distinct distractors from OTHER parts of the transcript (rotated per question for variety)
                distractors: List[str] = []
                n_items = len(qa_items)
                for offset in range(1, n_items):
                    other_idx = (idx + offset * 2) % n_items
                    if other_idx == idx:
                        continue
                    _, other_sent = qa_items[other_idx]
                    cand = QuestionGenerator._shorten(other_sent, 155)
                    if cand != correct_text and cand not in distractors:
                        if term.lower() not in cand.lower():
                            distractors.append(cand)
                    if len(distractors) == 3:
                        break
                if len(distractors) < 3:
                    for other_idx, (_, other_sent) in enumerate(qa_items):
                        if other_idx == idx:
                            continue
                        cand = QuestionGenerator._shorten(other_sent, 155)
                        if cand != correct_text and cand not in distractors:
                            distractors.append(cand)
                        if len(distractors) == 3:
                            break

                for fb in fallback_distractors:
                    if len(distractors) >= 3:
                        break
                    if fb not in distractors and fb != correct_text:
                        distractors.append(fb)

                # Rotate the correct answer slot across A, B, C, D
                correct_pos = idx % 4
                raw_options = distractors[:3]
                raw_options.insert(correct_pos, correct_text)

                labeled_options = [f"{letters[i]}) {opt}" for i, opt in enumerate(raw_options[:4])]
                correct_labeled = labeled_options[correct_pos]

                # Craft a clean, non-giveaway question stem referencing the real transcript concept
                if term and term.lower() != topic_title.lower() and not term.lower().startswith("key point"):
                    stem_variants = [
                        f"According to the lecture, which statement best explains **{term}**?",
                        f"What key point did the lecture highlight regarding **{term}**?",
                        f"Which of the following accurately describes **{term}** as discussed in the lecture?",
                        f"How is **{term}** characterized in this lecture?",
                    ]
                    q_text = stem_variants[idx % len(stem_variants)].replace("**", "")
                else:
                    q_text = f"Which of the following statements accurately reflects a key concept taught in {topic_title}?"

                pool.append({
                    "question": q_text,
                    "options": labeled_options,
                    "correct_answer": correct_labeled,
                    "explanation": f"Based on the lecture transcript: {fact_sent}",
                    "question_type": "multiple_choice",
                    "difficulty": difficulty,
                })

        # -----------------------------------------------------------------
        # 2. TRUE / FALSE QUESTIONS
        # -----------------------------------------------------------------
        elif question_type == "true_false":
            candidates = [s for _, s in concepts] + [s for s in good_sentences if s not in {cs for _, cs in concepts}]
            for idx, sent in enumerate(candidates[:count]):
                make_true = (idx % 2 == 0)
                if make_true:
                    pool.append({
                        "question": f"True or False: {sent}",
                        "options": ["True", "False"],
                        "correct_answer": "True",
                        "explanation": f"True — this statement directly matches what was explained in the lecture.",
                        "question_type": "true_false",
                        "difficulty": difficulty,
                    })
                else:
                    false_stmt = QuestionGenerator._negate_statement(sent)
                    pool.append({
                        "question": f"True or False: {false_stmt}",
                        "options": ["True", "False"],
                        "correct_answer": "False",
                        "explanation": f"False — according to the lecture: {sent}",
                        "question_type": "true_false",
                        "difficulty": difficulty,
                    })

        # -----------------------------------------------------------------
        # 3. SHORT ANSWER QUESTIONS
        # -----------------------------------------------------------------
        elif question_type == "short_answer":
            for idx, (term, sent) in enumerate(concepts[:count]):
                related = [
                    s for _, _, s in scored
                    if term.lower() in s.lower() and s != sent
                ][:1]
                model_ans = " ".join([sent] + related)
                if term and not term.lower().startswith("key point"):
                    q_text = f"Briefly explain what the lecture teaches about {term}."
                else:
                    q_text = f"Summarize key concept #{idx + 1} covered in {topic_title}."

                pool.append({
                    "question": q_text,
                    "options": None,
                    "correct_answer": model_ans,
                    "explanation": f"A strong short answer clearly explains {term} using details from the lecture.",
                    "question_type": "short_answer",
                    "difficulty": difficulty,
                })

            # Top up if count > len(concepts)
            if len(pool) < count and examples:
                for ex in examples:
                    if len(pool) >= count:
                        break
                    pool.append({
                        "question": f"Describe one practical example discussed in {topic_title}.",
                        "options": None,
                        "correct_answer": ex,
                        "explanation": "Grounded directly in the real-world example explained during the lecture.",
                        "question_type": "short_answer",
                        "difficulty": difficulty,
                    })

        # -----------------------------------------------------------------
        # 4. LONG ANSWER / ESSAY QUESTIONS
        # -----------------------------------------------------------------
        else:
            for idx, (term, sent) in enumerate(concepts[:count]):
                related = [
                    s for _, _, s in scored
                    if term.lower() in s.lower() and s != sent
                ][:2]
                ex_note = f" Example from lecture: {examples[idx % len(examples)]}" if examples else ""
                model_ans = " ".join([sent] + related) + ex_note
                q_text = (
                    f"Discuss {term} in detail as presented in this lecture, explaining why it matters "
                    f"and supporting your answer with examples."
                    if term and not term.lower().startswith("key point")
                    else f"Provide a comprehensive explanation of the main ideas presented in {topic_title}."
                )
                pool.append({
                    "question": q_text,
                    "options": None,
                    "correct_answer": model_ans.strip(),
                    "explanation": f"Full marks require defining {term}, explaining the supporting ideas from the lecture, and providing a relevant example.",
                    "question_type": "long_answer",
                    "difficulty": difficulty,
                })

        if not pool:
            pool.append({
                "question": f"Explain the main topic covered in {topic_title}.",
                "options": None if question_type in ("short_answer", "long_answer") else [
                    f"A) Core concepts introduced in {topic_title}",
                    "B) Unrelated background trivia",
                    "C) None of the lecture concepts",
                    "D) Hardware assembly only",
                ],
                "correct_answer": (
                    f"Core concepts introduced in {topic_title}."
                    if question_type in ("short_answer", "long_answer")
                    else f"A) Core concepts introduced in {topic_title}"
                ),
                "explanation": f"Grounded in {topic_title}.",
                "question_type": question_type,
                "difficulty": difficulty,
            })

        return pool[:count]


question_generator = QuestionGenerator()
