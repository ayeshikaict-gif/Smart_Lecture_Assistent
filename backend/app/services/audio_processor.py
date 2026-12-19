import os
import wave
import re
import subprocess
from typing import Optional, Tuple
try:
    import imageio_ffmpeg
except ImportError:
    imageio_ffmpeg = None
from app.config import settings

class AudioProcessor:
    @staticmethod
    def get_ffmpeg_binary() -> str:
        """Returns the path to the ffmpeg executable."""
        if imageio_ffmpeg is not None:
            try:
                return imageio_ffmpeg.get_ffmpeg_exe()
            except Exception:
                pass
        return "ffmpeg"

    @staticmethod
    def validate_audio_file(file_path: str, file_size: int) -> Tuple[bool, Optional[str]]:
        """Validates extension and file size limit."""
        _, ext = os.path.splitext(file_path.lower())
        if ext not in settings.ALLOWED_AUDIO_EXTENSIONS:
            return False, f"Unsupported audio format '{ext}'. Allowed formats: {', '.join(settings.ALLOWED_AUDIO_EXTENSIONS)}"
        
        max_bytes = settings.MAX_AUDIO_SIZE_MB * 1024 * 1024
        if file_size > max_bytes:
            return False, f"File size exceeds limit of {settings.MAX_AUDIO_SIZE_MB}MB."
            
        return True, None

    @staticmethod
    def get_audio_duration(file_path: str) -> float:
        """
        Determines exact audio duration in seconds using FFmpeg, miniaudio, or wave.
        """
        if not os.path.exists(file_path):
            return 0.0

        ffmpeg_bin = AudioProcessor.get_ffmpeg_binary()
        try:
            cmd = [ffmpeg_bin, "-i", file_path]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)
            m = re.search(r'Duration:\s*(\d+):(\d+):(\d+\.?\d*)', res.stderr)
            if m:
                h, mins, s = float(m.group(1)), float(m.group(2)), float(m.group(3))
                return round(h * 3600 + mins * 60 + s, 2)
        except Exception as e:
            print(f"[AudioProcessor] FFmpeg duration probe failed: {e}")

        # Fallback to wave if WAV
        if file_path.lower().endswith(".wav"):
            try:
                with wave.open(file_path, 'rb') as wf:
                    frames = wf.getnframes()
                    rate = wf.getframerate()
                    if rate > 0:
                        return round(frames / float(rate), 2)
            except Exception:
                pass

        # Estimate from file size
        try:
            size_bytes = os.path.getsize(file_path)
            return max(5.0, round(size_bytes / 16000.0, 2))
        except Exception:
            return 60.0

    @staticmethod
    def ensure_web_compatible_audio(file_path: str) -> str:
        """
        Ensures the audio file can be played in any browser HTML5 audio element.
        Converts WhatsApp OGG (Opus), M4A, AAC, etc., to standard MP3.
        Returns the path to the playable audio file.
        """
        if not os.path.exists(file_path):
            return file_path

        base, ext = os.path.splitext(file_path)
        ext_lower = ext.lower()

        # Standard WAV and MP3 are natively playable in modern browsers
        if ext_lower in [".mp3", ".wav"]:
            # If MP3 has non-trivial size, keep it
            if os.path.getsize(file_path) > 100:
                return file_path

        ffmpeg_bin = AudioProcessor.get_ffmpeg_binary()
        mp3_path = f"{base}_web.mp3"
        
        try:
            cmd = [
                ffmpeg_bin, "-y",
                "-i", file_path,
                "-vn",
                "-c:a", "libmp3lame",
                "-b:a", "128k",
                "-ar", "44100",
                mp3_path
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=60)
            if res.returncode == 0 and os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 0:
                print(f"[AudioProcessor] Successfully converted '{ext_lower}' to web MP3: {mp3_path}")
                return mp3_path
            else:
                print(f"[AudioProcessor] FFmpeg web conversion warning: {res.stderr[:200]}")
        except Exception as e:
            print(f"[AudioProcessor] Failed to convert to MP3: {e}")

        return file_path

    @staticmethod
    def convert_to_wav_for_stt(file_path: str) -> Optional[str]:
        """
        Converts any audio file to 16kHz mono 16-bit PCM WAV for SpeechRecognition.
        Uses a unique suffix to avoid file-lock collisions on Windows.
        """
        if not os.path.exists(file_path):
            return None

        import uuid
        ffmpeg_bin = AudioProcessor.get_ffmpeg_binary()
        base, _ = os.path.splitext(file_path)
        wav_path = f"{base}_stt_16k_{uuid.uuid4().hex[:8]}.wav"

        try:
            cmd = [
                ffmpeg_bin, "-y",
                "-i", file_path,
                "-vn",
                "-ar", "16000",
                "-ac", "1",
                "-c:a", "pcm_s16le",
                wav_path
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=60)
            if res.returncode == 0 and os.path.exists(wav_path):
                return wav_path
            else:
                print(f"[AudioProcessor] STT WAV conversion warning: {res.stderr[:200]}")
        except Exception as e:
            print(f"[AudioProcessor] Failed to convert to STT WAV: {e}")

        return None

audio_processor = AudioProcessor()

