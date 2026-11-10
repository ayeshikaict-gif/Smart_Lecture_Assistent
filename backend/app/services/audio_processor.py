import os
import wave
import subprocess
from typing import Optional, Tuple
from app.config import settings

class AudioProcessor:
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
        Determines audio duration in seconds using standard libraries or ffprobe if available.
        Falls back to byte-rate estimation for compressed MP3/M4A files.
        """
        if not os.path.exists(file_path):
            return 0.0

        # Attempt 1: Standard Python wave module (for .wav)
        if file_path.lower().endswith(".wav"):
            try:
                with wave.open(file_path, 'rb') as wf:
                    frames = wf.getnframes()
                    rate = wf.getframerate()
                    if rate > 0:
                        return round(frames / float(rate), 2)
            except Exception:
                pass

        # Attempt 2: ffprobe if installed
        try:
            cmd = [
                "ffprobe", "-v", "error", "-show_entries",
                "format=duration", "-of", "default=noprint_wrappers=1:nokey=1",
                file_path
            ]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
            if result.returncode == 0 and result.stdout.strip():
                return round(float(result.stdout.strip()), 2)
        except Exception:
            pass

        # Attempt 3: Heuristic based on file size (standard lecture audio ~128 kbps = 16 KB/s)
        try:
            size_bytes = os.path.getsize(file_path)
            # Estimate ~16000 bytes per second for typical 128 kbps MP3/AAC
            estimated_duration = max(30.0, round(size_bytes / 16000.0, 2))
            return estimated_duration
        except Exception:
            return 300.0 # Default 5 minutes fallback

audio_processor = AudioProcessor()
