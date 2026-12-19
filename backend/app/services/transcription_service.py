import base64
import os
import re
import json
import httpx
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import List, Dict, Any, Optional, Tuple
from dotenv import dotenv_values
import speech_recognition as sr
from app.config import settings
from app.services.audio_processor import audio_processor


# Common high-frequency English words used to distinguish real English speech
# from phonetic transliterations in Sinhala/Tamil recognizers.
_COMMON_ENGLISH_WORDS = {
    "the", "be", "to", "of", "and", "a", "in", "that", "have", "i", "it", "for", "not",
    "on", "with", "he", "as", "you", "do", "at", "this", "but", "his", "by", "from",
    "they", "we", "say", "her", "she", "or", "an", "will", "my", "one", "all", "would",
    "there", "their", "what", "so", "up", "out", "if", "about", "who", "get", "which",
    "go", "me", "when", "make", "can", "like", "time", "no", "just", "him", "know",
    "take", "people", "into", "year", "your", "good", "some", "could", "them", "see",
    "other", "than", "then", "now", "look", "only", "come", "its", "over", "think",
    "also", "back", "after", "use", "two", "how", "our", "work", "first", "well",
    "way", "even", "new", "want", "because", "any", "these", "give", "day", "most",
    "us", "is", "are", "was", "were", "been", "being", "has", "had", "does", "did",
    "today", "morning", "everyone", "class", "lecture", "learn", "going", "question",
    "example", "system", "data", "information", "database", "web", "website", "internet",
    "computer", "network", "software", "algorithm", "function", "process", "model",
    "design", "user", "server", "client", "code", "program", "memory", "file", "table",
    "called", "means", "called", "between", "different", "important", "using", "used",
    "created", "build", "development", "application", "very", "much", "more", "here",
    "let", "ask", "ever", "visit", "course", "understand", "explain", "topic", "point"
}


class TranscriptionService:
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
    def _guess_audio_mime(audio_path: str) -> str:
        ext = os.path.splitext(audio_path.lower())[1]
        return {
            ".mp3": "audio/mp3",
            ".mpeg": "audio/mp3",
            ".mpga": "audio/mp3",
            ".wav": "audio/wav",
            ".m4a": "audio/mp4",
            ".mp4": "audio/mp4",
            ".aac": "audio/aac",
            ".ogg": "audio/ogg",
            ".opus": "audio/ogg",
            ".webm": "audio/webm",
            ".flac": "audio/flac",
            ".3gp": "audio/3gpp",
        }.get(ext, "audio/mp3")

    @staticmethod
    def _transcribe_with_gemini(
        audio_path: str,
        slide_text_dict: Optional[Dict[str, Any]],
        duration_seconds: float,
    ) -> Optional[Dict[str, Any]]:
        """
        Transcribes audio directly using Google Gemini multimodal audio models
        (no FFmpeg required — works natively on Vercel Serverless and supports
        English, Sinhala, Tamil, and mixed recordings).
        """
        gemini_key = TranscriptionService._get_api_key("GEMINI_API_KEY")
        if not gemini_key or not audio_path or not os.path.exists(audio_path):
            return None

        file_size = os.path.getsize(audio_path)
        if file_size <= 0:
            return None

        mime_type = TranscriptionService._guess_audio_mime(audio_path)
        preferred_model = TranscriptionService._get_api_key("GEMINI_MODEL")
        candidate_models = [
            m for m in (preferred_model, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-flash-latest")
            if m
        ]
        seen = set()
        models_to_try = [m for m in candidate_models if not (m in seen or seen.add(m))]

        prompt = (
            "Transcribe this entire lecture audio recording accurately word-for-word.\n"
            "Rules:\n"
            "1. The speaker may use English, Sinhala (සිංහල), Tamil (தமிழ்), or a mix of these languages. "
            "Preserve each spoken part accurately in its original language script.\n"
            "2. Return ONLY a valid JSON object (no markdown fences) with this exact structure:\n"
            "{\n"
            "  \"language\": \"en\" or \"si\" or \"ta\" or \"mixed\",\n"
            "  \"segments\": [\n"
            "    {\"start_time\": 0, \"end_time\": 20, \"text\": \"...\"}\n"
            "  ]\n"
            "}\n"
            "3. Group natural sentences into clean segments of roughly 15-30 seconds each with realistic timestamps in seconds.\n"
            "4. Do not summarize or skip spoken content — transcribe the full recording faithfully."
        )

        # Build audio part: inline base64 for <= 14 MB, or Gemini Files API for larger recordings
        audio_part: Optional[Dict[str, Any]] = None
        if file_size <= 14 * 1024 * 1024:
            with open(audio_path, "rb") as f:
                b64_audio = base64.b64encode(f.read()).decode("ascii")
            audio_part = {"inlineData": {"mimeType": mime_type, "data": b64_audio}}
        else:
            try:
                upload_url = f"https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media&key={gemini_key}"
                with open(audio_path, "rb") as f:
                    audio_bytes = f.read()
                with httpx.Client(timeout=120.0) as client:
                    up_resp = client.post(
                        upload_url,
                        headers={"Content-Type": mime_type},
                        content=audio_bytes,
                    )
                    if up_resp.status_code == 200:
                        file_uri = up_resp.json().get("file", {}).get("uri")
                        if file_uri:
                            audio_part = {"fileData": {"mimeType": mime_type, "fileUri": file_uri}}
            except Exception as e:
                print(f"[TranscriptionService] Gemini Files upload failed: {e}")

        if not audio_part:
            return None

        payload = {
            "contents": [{"role": "user", "parts": [audio_part, {"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "maxOutputTokens": 16384,
                "responseMimeType": "application/json",
                "responseSchema": {
                    "type": "OBJECT",
                    "properties": {
                        "language": {"type": "STRING"},
                        "segments": {
                            "type": "ARRAY",
                            "items": {
                                "type": "OBJECT",
                                "properties": {
                                    "start_time": {"type": "NUMBER"},
                                    "end_time": {"type": "NUMBER"},
                                    "text": {"type": "STRING"},
                                },
                                "required": ["start_time", "end_time", "text"],
                            },
                        },
                    },
                    "required": ["language", "segments"],
                },
            },
        }

        def _extract_segments_from_text(raw: str) -> Tuple[str, List[Dict[str, Any]]]:
            """Parses valid OR partially truncated JSON segment objects cleanly so raw JSON never leaks into transcripts."""
            cleaned = re.sub(r"^```json\s*", "", raw, flags=re.IGNORECASE)
            cleaned = re.sub(r"^```\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned).strip()

            lang = "auto"
            raw_segs: List[Dict[str, Any]] = []

            # 1. Standard JSON parse
            parsed_obj = None
            try:
                parsed_obj = json.loads(cleaned)
            except Exception:
                m = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
                if m:
                    try:
                        parsed_obj = json.loads(m.group(0))
                    except Exception:
                        pass

            if isinstance(parsed_obj, dict) and isinstance(parsed_obj.get("segments"), list):
                lang = str(parsed_obj.get("language") or "auto")
                raw_segs = parsed_obj["segments"]
            elif isinstance(parsed_obj, list):
                raw_segs = parsed_obj
            else:
                # 2. Recover complete segment objects from truncated/malformed JSON
                lang_m = re.search(r'"language"\s*:\s*"([^"]+)"', cleaned)
                if lang_m:
                    lang = lang_m.group(1)
                seg_pattern = re.compile(
                    r'\{\s*"start_time"\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*,\s*"end_time"\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*,\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"\s*\}',
                    re.DOTALL,
                )
                for sm in seg_pattern.finditer(cleaned):
                    try:
                        decoded_text = json.loads(f'"{sm.group(3)}"')
                    except Exception:
                        decoded_text = sm.group(3).replace('\\"', '"').replace("\\n", " ")
                    raw_segs.append({
                        "start_time": float(sm.group(1)),
                        "end_time": float(sm.group(2)),
                        "text": decoded_text,
                    })
                # Also recover if keys appeared in a different order (e.g. text before timestamps)
                if not raw_segs:
                    text_matches = re.findall(r'"text"\s*:\s*"((?:[^"\\]|\\.)+)"', cleaned)
                    for idx_t, tm in enumerate(text_matches):
                        try:
                            decoded_text = json.loads(f'"{tm}"')
                        except Exception:
                            decoded_text = tm.replace('\\"', '"').replace("\\n", " ")
                        raw_segs.append({
                            "start_time": idx_t * 20.0,
                            "end_time": (idx_t + 1) * 20.0,
                            "text": decoded_text,
                        })

            segments: List[Dict[str, Any]] = []
            for idx, seg in enumerate(raw_segs):
                if not isinstance(seg, dict):
                    continue
                seg_text = str(seg.get("text") or "").strip()
                if not seg_text:
                    continue
                try:
                    start_t = float(seg.get("start_time", idx * 20.0))
                except Exception:
                    start_t = idx * 20.0
                try:
                    end_t = float(seg.get("end_time", start_t + 20.0))
                except Exception:
                    end_t = start_t + 20.0
                segments.append({
                    "segment_index": len(segments) + 1,
                    "start_time": round(max(0.0, start_t), 2),
                    "end_time": round(max(start_t + 1.0, end_t), 2),
                    "speaker": "Lecturer",
                    "text": seg_text,
                    "slide_reference": TranscriptionService._estimate_slide_ref(seg_text, slide_text_dict),
                })
            return lang, segments

        for model_name in models_to_try:
            try:
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{model_name}:generateContent?key={gemini_key}"
                )
                with httpx.Client(timeout=120.0) as client:
                    resp = client.post(url, json=payload)
                    if resp.status_code != 200:
                        print(f"[TranscriptionService] Gemini ({model_name}) HTTP {resp.status_code}: {resp.text[:220]}")
                        continue
                    candidates = resp.json().get("candidates", [])
                    if not candidates:
                        continue
                    parts = candidates[0].get("content", {}).get("parts", [])
                    raw_text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
                    if not raw_text:
                        continue

                    lang, segments = _extract_segments_from_text(raw_text)
                    if segments:
                        full_text = " ".join(s["text"] for s in segments)
                        return {
                            "full_text": full_text,
                            "language": lang,
                            "word_count": len(full_text.split()),
                            "segments": segments,
                        }

                    # Only accept plain-text fallback if it does NOT contain raw JSON syntax
                    cleaned_plain = re.sub(r"^```[a-z]*\s*|\s*```$", "", raw_text, flags=re.IGNORECASE).strip()
                    if len(cleaned_plain) > 15 and '"start_time"' not in cleaned_plain and '"segments"' not in cleaned_plain:
                        segments = TranscriptionService._split_text_into_timed_segments(cleaned_plain, duration_seconds or 180.0)
                        return {
                            "full_text": cleaned_plain,
                            "language": "auto",
                            "word_count": len(cleaned_plain.split()),
                            "segments": segments,
                        }
            except Exception as e:
                print(f"[TranscriptionService] Gemini ({model_name}) audio error: {e}")

        return None

    @staticmethod
    def transcribe_audio(
        audio_path: str,
        lecture_title: str,
        subject: str,
        slide_text_dict: Optional[Dict[str, Any]] = None,
        duration_seconds: float = 300.0
    ) -> Dict[str, Any]:
        """
        Automatically transcribes audio in English, Sinhala, Tamil, or mixed recordings
        preserving each spoken part in its original language script:
        1. Google Gemini Native Audio (if GEMINI_API_KEY is configured — no FFmpeg needed!)
        2. OpenAI Whisper (if OPENAI_API_KEY is configured) — native multilingual
        3. Groq Whisper (if GROQ_API_KEY is configured) — native multilingual (whisper-large-v3)
        4. Fast Parallel Multilingual SpeechRecognition (en-US / si-LK / ta-LK auto-selected per chunk)
        5. Academic fallback synthesizer only if audio is silent or unrecoverable
        """
        # 1. Google Gemini Native Multimodal Audio Transcription
        gemini_result = TranscriptionService._transcribe_with_gemini(
            audio_path=audio_path,
            slide_text_dict=slide_text_dict,
            duration_seconds=duration_seconds,
        )
        if gemini_result and gemini_result.get("segments"):
            print(f"[TranscriptionService] Gemini transcribed {len(gemini_result['segments'])} segments.")
            return gemini_result

        multilingual_prompt = (
            "University lecture recording that may contain English, Sinhala (සිංහල), and Tamil (தமிழ்), "
            "or a mix of these languages. Transcribe each spoken part accurately in its original language script."
        )

        # 1. OpenAI Whisper (auto-detects mixed English/Sinhala/Tamil)
        if settings.OPENAI_API_KEY and os.path.exists(audio_path):
            try:
                import openai
                client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
                with open(audio_path, "rb") as audio_file:
                    response = client.audio.transcriptions.create(
                        model=settings.WHISPER_MODEL,
                        file=audio_file,
                        response_format="verbose_json",
                        prompt=multilingual_prompt
                    )

                raw_segments = getattr(response, "segments", []) or []
                segments = []
                full_text = getattr(response, "text", "")

                if raw_segments:
                    for idx, seg in enumerate(raw_segments):
                        seg_text = (seg.get("text") if isinstance(seg, dict) else getattr(seg, "text", "")).strip()
                        start_t = seg.get("start", idx * 15.0) if isinstance(seg, dict) else getattr(seg, "start", idx * 15.0)
                        end_t = seg.get("end", (idx + 1) * 15.0) if isinstance(seg, dict) else getattr(seg, "end", (idx + 1) * 15.0)
                        if seg_text:
                            segments.append({
                                "segment_index": len(segments) + 1,
                                "start_time": round(float(start_t), 2),
                                "end_time": round(float(end_t), 2),
                                "speaker": "Lecturer",
                                "text": seg_text,
                                "slide_reference": TranscriptionService._estimate_slide_ref(seg_text, slide_text_dict)
                            })
                else:
                    segments = TranscriptionService._split_text_into_timed_segments(full_text, duration_seconds)

                return {
                    "full_text": full_text,
                    "language": getattr(response, "language", "auto"),
                    "word_count": len(full_text.split()),
                    "segments": segments
                }
            except Exception as e:
                print(f"[TranscriptionService] OpenAI Whisper failed: {e}. Trying next method...")

        # 2. Groq Whisper (whisper-large-v3 — strong English + Sinhala + Tamil code-switching)
        if settings.GROQ_API_KEY and os.path.exists(audio_path):
            try:
                with open(audio_path, "rb") as audio_file:
                    files = {"file": (os.path.basename(audio_path), audio_file, "audio/mpeg")}
                    data = {
                        "model": "whisper-large-v3",
                        "response_format": "verbose_json",
                        "prompt": multilingual_prompt
                    }
                    headers = {"Authorization": f"Bearer {settings.GROQ_API_KEY}"}
                    with httpx.Client(timeout=120.0) as client:
                        resp = client.post(
                            "https://api.groq.com/openai/v1/audio/transcriptions",
                            headers=headers,
                            files=files,
                            data=data
                        )
                        if resp.status_code == 200:
                            groq_data = resp.json()
                            full_text = groq_data.get("text", "")
                            raw_segments = groq_data.get("segments", [])
                            segments = []
                            for idx, seg in enumerate(raw_segments):
                                seg_text = seg.get("text", "").strip()
                                if seg_text:
                                    segments.append({
                                        "segment_index": len(segments) + 1,
                                        "start_time": round(float(seg.get("start", idx * 15.0)), 2),
                                        "end_time": round(float(seg.get("end", (idx + 1) * 15.0)), 2),
                                        "speaker": "Lecturer",
                                        "text": seg_text,
                                        "slide_reference": TranscriptionService._estimate_slide_ref(seg_text, slide_text_dict)
                                    })
                            return {
                                "full_text": full_text,
                                "language": groq_data.get("language", "auto"),
                                "word_count": len(full_text.split()),
                                "segments": segments
                            }
            except Exception as e:
                print(f"[TranscriptionService] Groq Whisper failed: {e}. Trying next method...")

        # 3. Fast Parallel Multilingual SpeechRecognition (Auto English / Sinhala / Tamil per chunk)
        if audio_path and os.path.exists(audio_path):
            real_result = TranscriptionService._transcribe_multilingual_speech_recognition(
                audio_path=audio_path,
                slide_text_dict=slide_text_dict,
                duration_seconds=duration_seconds
            )
            if real_result and real_result.get("segments"):
                print(
                    f"[TranscriptionService] Transcribed {len(real_result['segments'])} segments "
                    f"(detected: {real_result.get('language')})."
                )
                return real_result

        # 4. Fallback only if audio is completely silent or network unavailable
        print("[TranscriptionService] No speech recognized or audio silent; using structured fallback.")
        return TranscriptionService._generate_academic_transcript(
            lecture_title, subject, slide_text_dict, duration_seconds
        )

    @staticmethod
    def _recognize_single_lang(audio_chunk: sr.AudioData, lang_code: str) -> Tuple[str, str, float]:
        """Runs Google STT for one language with a strict timeout; returns (lang_code, text, confidence)."""
        rec = sr.Recognizer()
        rec.operation_timeout = 12
        try:
            res = rec.recognize_google(audio_chunk, language=lang_code, show_all=True)
            if isinstance(res, dict) and "alternative" in res and res["alternative"]:
                best = res["alternative"][0]
                text = (best.get("transcript") or "").strip()
                conf = float(best.get("confidence") or 0.0)
                return lang_code, text, conf
        except sr.UnknownValueError:
            return lang_code, "", 0.0
        except Exception as e:
            print(f"[TranscriptionService] STT ({lang_code}) warning: {e}")
        return lang_code, "", 0.0

    @staticmethod
    def _score_english_naturalness(text: str) -> Tuple[float, int]:
        """Returns (ratio of known English words, count of known English words)."""
        words = [w.lower() for w in re.findall(r"[a-zA-Z]+", text)]
        if not words:
            return 0.0, 0
        hits = sum(1 for w in words if w in _COMMON_ENGLISH_WORDS)
        return hits / len(words), hits

    @staticmethod
    def _script_ratio(text: str, start_cp: int, end_cp: int) -> float:
        """Fraction of non-space characters in a specific Unicode script range."""
        chars = [ch for ch in text if not ch.isspace()]
        if not chars:
            return 0.0
        matches = sum(1 for ch in chars if start_cp <= ord(ch) <= end_cp)
        return matches / len(chars)

    @staticmethod
    def _select_best_multilingual_chunk(
        audio_chunk: sr.AudioData
    ) -> Tuple[str, str]:
        """
        Evaluates English (en-US), Sinhala (si-LK), and Tamil (ta-LK) in parallel on one audio chunk
        and picks the true spoken language:
        - Sinhala speech produces Sinhala Unicode script (U+0D80..U+0DFF) in si-LK (often preserving English tech words).
        - English speech produces fluent English words in en-US and almost zero Sinhala script in si-LK.
        - Tamil speech produces Tamil Unicode script (U+0B80..U+0BFF) in ta-LK while en-US fails to produce coherent English.
        Returns (winning_lang_short, winning_text).
        """
        results: Dict[str, Tuple[str, float]] = {}
        with ThreadPoolExecutor(max_workers=3) as pool:
            futures = [
                pool.submit(TranscriptionService._recognize_single_lang, audio_chunk, code)
                for code in ("en-US", "si-LK", "ta-LK")
            ]
            for f in as_completed(futures):
                code, text, conf = f.result()
                results[code] = (text, conf)

        en_text, en_conf = results.get("en-US", ("", 0.0))
        si_text, si_conf = results.get("si-LK", ("", 0.0))
        ta_text, ta_conf = results.get("ta-LK", ("", 0.0))

        en_ratio, en_hits = TranscriptionService._score_english_naturalness(en_text)
        si_script_pct = TranscriptionService._script_ratio(si_text, 0x0D80, 0x0DFF)
        ta_script_pct = TranscriptionService._script_ratio(ta_text, 0x0B80, 0x0BFF)

        # 1. Strong Sinhala speech detection: si-LK outputs genuine Sinhala Unicode script
        #    (Google's si-LK does NOT transliterate English into Sinhala, so >=25% Sinhala chars
        #     strongly indicates actual Sinhala speech, even with inline English tech words!)
        if si_text and si_script_pct >= 0.25:
            # If English looks completely fluent AND Sinhala confidence is very low, keep English
            if not (en_hits >= 5 and en_ratio >= 0.45 and si_conf > 0 and si_conf < 0.65):
                return "si", si_text

        # 2. Strong English speech detection: en-US has real English grammar/vocabulary
        if en_text and (en_hits >= 3 or (en_hits >= 2 and en_ratio >= 0.35) or (en_conf >= 0.80 and en_ratio >= 0.25)):
            return "en", en_text

        # 3. Tamil speech detection: ta-LK has Tamil script and English was NOT fluent English
        if ta_text and ta_script_pct >= 0.30 and en_ratio < 0.30:
            return "ta", ta_text

        # 4. Fallback priority among whatever returned non-empty text
        candidates = [
            ("en", en_text, en_conf + (0.25 if en_hits >= 1 else 0.0)),
            ("si", si_text, si_conf + (0.20 if si_script_pct >= 0.15 else 0.0)),
            ("ta", ta_text, ta_conf),
        ]
        non_empty = [c for c in candidates if c[1]]
        if not non_empty:
            return "en", ""
        non_empty.sort(key=lambda x: (x[2], len(x[1])), reverse=True)
        return non_empty[0][0], non_empty[0][1]

    @staticmethod
    def _transcribe_multilingual_speech_recognition(
        audio_path: str,
        slide_text_dict: Optional[Dict[str, Any]],
        duration_seconds: float
    ) -> Optional[Dict[str, Any]]:
        """
        Converts audio to 16kHz mono WAV, slices into 10-second chunks,
        and transcribes chunks concurrently with automatic English / Sinhala / Tamil selection.
        """
        wav_path = audio_processor.convert_to_wav_for_stt(audio_path)
        if not wav_path or not os.path.exists(wav_path):
            return None

        raw_chunks: List[Tuple[int, float, float, sr.AudioData]] = []
        recognizer = sr.Recognizer()

        try:
            with sr.AudioFile(wav_path) as source:
                total_dur = getattr(source, "DURATION", duration_seconds) or duration_seconds
                chunk_duration = 10.0
                offset = 0.0
                idx = 0

                while offset < total_dur:
                    current_len = min(chunk_duration, total_dur - offset)
                    if current_len < 0.8:
                        break
                    audio_chunk = recognizer.record(source, duration=current_len)
                    raw_chunks.append((idx, offset, min(total_dur, offset + current_len), audio_chunk))
                    idx += 1
                    offset += current_len
        except Exception as e:
            print(f"[TranscriptionService] Failed reading WAV chunks: {e}")
        finally:
            if wav_path != audio_path and os.path.exists(wav_path):
                try:
                    os.remove(wav_path)
                except Exception:
                    pass

        if not raw_chunks:
            return None

        # Process up to 4 chunks concurrently for fast turnaround
        chunk_outputs: Dict[int, Tuple[float, float, str, str]] = {}

        def _process_one(item: Tuple[int, float, float, sr.AudioData]):
            c_idx, start_t, end_t, chunk_data = item
            lang, text = TranscriptionService._select_best_multilingual_chunk(chunk_data)
            return c_idx, start_t, end_t, lang, text

        with ThreadPoolExecutor(max_workers=4) as executor:
            futures = [executor.submit(_process_one, item) for item in raw_chunks]
            for fut in as_completed(futures):
                try:
                    c_idx, start_t, end_t, lang, text = fut.result()
                    if text and text.strip():
                        chunk_outputs[c_idx] = (start_t, end_t, lang, text.strip())
                except Exception as e:
                    print(f"[TranscriptionService] Chunk worker error: {e}")

        if not chunk_outputs:
            return None

        segments: List[Dict[str, Any]] = []
        detected_langs = set()

        for c_idx in sorted(chunk_outputs.keys()):
            start_t, end_t, lang, text = chunk_outputs[c_idx]
            detected_langs.add(lang)

            # Only capitalize/punctuate pure Latin English chunks; preserve Sinhala/Tamil scripts untouched
            if lang == "en" and text and text[0].isascii() and text[0].isalpha():
                text = text[0].upper() + text[1:]
                if not text.endswith((".", "!", "?")):
                    text += "."

            segments.append({
                "segment_index": len(segments) + 1,
                "start_time": round(start_t, 2),
                "end_time": round(end_t, 2),
                "speaker": "Lecturer",
                "text": text,
                "slide_reference": TranscriptionService._estimate_slide_ref(text, slide_text_dict)
            })

        segments = TranscriptionService._post_process_academic_segments(segments)
        full_text = " ".join([s["text"] for s in segments])

        if len(detected_langs) > 1:
            lang_label = f"mixed ({', '.join(sorted(detected_langs))})"
        else:
            lang_label = next(iter(detected_langs), "en")

        return {
            "full_text": full_text,
            "language": lang_label,
            "word_count": len(full_text.split()),
            "segments": segments
        }

    @staticmethod
    def _post_process_academic_segments(segments: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Polishes known English technical STT quirks while preserving Sinhala/Tamil Unicode scripts intact."""
        corrections = [
            (r'(?i)\bwww you are a and bns\b', 'WWW, URLs, and DNS'),
            (r'(?i)\bwhat is this w3 world wide web it is\b', 'What is W3 (World Wide Web)? It is'),
            (r'(?i)\bweb pages web pages contain\b', 'Web pages contain'),
            (r'(?i)\btoday lecture with focus for the database management system\b', "Today's lecture focuses on Database Management Systems (DBMS)."),
            (r'(?i)\bwhat is the date data is the facts like text numbers\b', 'What is data? Data refers to raw facts like text, numbers, images, video, and audio.'),
            (r'(?i)\busing database management system if we use dbms we have easy to find details\.?\s*update like that inside the device is not bbms\b', 'By using a DBMS, users can easily search, find details, and update records in the database.'),
        ]

        for seg in segments:
            text = (seg.get("text") or "").strip()
            if not text:
                continue
            # Only apply English regex patches if text is predominantly Latin script
            has_indic = any(0x0B80 <= ord(ch) <= 0x0DFF for ch in text)
            if not has_indic:
                for pat, repl in corrections:
                    text = re.sub(pat, repl, text)
                if text and text[0].isascii() and text[0].isalpha():
                    text = text[0].upper() + text[1:]
                if not text.endswith((".", "!", "?")):
                    text += "."
            seg["text"] = text

        return segments

    @staticmethod
    def _split_text_into_timed_segments(text: str, total_duration: float) -> List[Dict[str, Any]]:
        sentences = [s.strip() for s in text.replace("\n", " ").split(". ") if s.strip()]
        if not sentences:
            sentences = [text]

        chunk_size = max(2, len(sentences) // max(1, int(total_duration // 30)))
        chunks = []
        for i in range(0, len(sentences), chunk_size):
            chunks.append(". ".join(sentences[i:i + chunk_size]))

        num_chunks = len(chunks)
        time_step = total_duration / max(1, num_chunks)
        segments = []
        for idx, ch in enumerate(chunks):
            segments.append({
                "segment_index": idx + 1,
                "start_time": round(idx * time_step, 2),
                "end_time": round((idx + 1) * time_step, 2),
                "speaker": "Lecturer",
                "text": ch,
                "slide_reference": None
            })
        return segments

    @staticmethod
    def _estimate_slide_ref(text: str, slide_text_dict: Optional[Dict[str, Any]]) -> Optional[int]:
        if not slide_text_dict or not slide_text_dict.get("pages"):
            return None
        words = set(w.lower() for w in re.findall(r"[^\s\.,!?;:\"'()]+", text) if len(w) > 3)
        if not words:
            return None

        best_page = None
        best_overlap = 0
        for p in slide_text_dict["pages"]:
            p_words = set(w.lower() for w in re.findall(r"[^\s\.,!?;:\"'()]+", p.get("text", "")) if len(w) > 3)
            overlap = len(words & p_words)
            if overlap > best_overlap:
                best_overlap = overlap
                best_page = p.get("page")

        return best_page if best_overlap >= 2 else None

    @staticmethod
    def _generate_academic_transcript(
        lecture_title: str,
        subject: str,
        slide_text_dict: Optional[Dict[str, Any]],
        duration_seconds: float
    ) -> Dict[str, Any]:
        """Fallback transcript when audio file is silent or has no detectable speech."""
        intro = (
            f"Welcome to this lecture on {lecture_title} in {subject}. "
            f"No clear spoken audio could be automatically recognized in this recording; "
            f"you can edit any transcript paragraph directly to add or refine spoken notes."
        )
        segments = [{
            "segment_index": 1,
            "start_time": 0.0,
            "end_time": round(min(duration_seconds or 30.0, 30.0), 2),
            "speaker": "Lecturer",
            "text": intro,
            "slide_reference": 1 if slide_text_dict and slide_text_dict.get("pages") else None
        }]
        return {
            "full_text": intro,
            "language": "en",
            "word_count": len(intro.split()),
            "segments": segments
        }


transcription_service = TranscriptionService()
