import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Headphones } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl: string;
  lectureTitle: string;
  durationSeconds?: number;
  onTimeUpdate?: (seconds: number) => void;
}

export interface AudioPlayerRef {
  seekTo: (seconds: number) => void;
}

export const AudioPlayer = forwardRef<AudioPlayerRef, AudioPlayerProps>(
  ({ audioUrl, lectureTitle, durationSeconds = 0, onTimeUpdate }, ref) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(durationSeconds || 0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [isMuted, setIsMuted] = useState(false);

    useImperativeHandle(ref, () => ({
      seekTo: (seconds: number) => {
        if (audioRef.current) {
          audioRef.current.currentTime = seconds;
          setCurrentTime(seconds);
          if (onTimeUpdate) onTimeUpdate(seconds);
          audioRef.current.play().catch(() => {});
          setIsPlaying(true);
        }
      },
    }));

    useEffect(() => {
      if (durationSeconds > 0) setDuration(durationSeconds);
    }, [durationSeconds]);

    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;

      const updateTime = () => {
        setCurrentTime(audio.currentTime);
        if (onTimeUpdate) onTimeUpdate(audio.currentTime);
      };
      const handleLoadedMetadata = () => {
        if (audio.duration && !isNaN(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      };
      const handleEnded = () => setIsPlaying(false);
      const handlePlay = () => setIsPlaying(true);
      const handlePause = () => setIsPlaying(false);

      audio.addEventListener('timeupdate', updateTime);
      audio.addEventListener('loadedmetadata', handleLoadedMetadata);
      audio.addEventListener('canplay', handleLoadedMetadata);
      audio.addEventListener('durationchange', handleLoadedMetadata);
      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);

      return () => {
        audio.removeEventListener('timeupdate', updateTime);
        audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
        audio.removeEventListener('canplay', handleLoadedMetadata);
        audio.removeEventListener('durationchange', handleLoadedMetadata);
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
      };
    }, [audioUrl, onTimeUpdate]);

    const togglePlay = () => {
      if (!audioRef.current) return;
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(() => {});
      }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = parseFloat(e.target.value);
      setCurrentTime(time);
      if (audioRef.current) audioRef.current.currentTime = time;
      if (onTimeUpdate) onTimeUpdate(time);
    };

    const skipTime = (amount: number) => {
      if (!audioRef.current) return;
      const nextTime = Math.min(Math.max(audioRef.current.currentTime + amount, 0), duration || 0);
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
      if (onTimeUpdate) onTimeUpdate(nextTime);
    };

    const cycleSpeed = () => {
      const speeds = [1, 1.25, 1.5, 1.75, 2];
      const nextSpeed = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
      setPlaybackRate(nextSpeed);
      if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
    };

    const toggleMute = () => {
      if (!audioRef.current) return;
      const nextVal = !isMuted;
      audioRef.current.muted = nextVal;
      setIsMuted(nextVal);
    };

    const formatTime = (seconds: number) => {
      if (isNaN(seconds) || seconds < 0) return '00:00';
      const h = Math.floor(seconds / 3600);
      const m = Math.floor((seconds % 3600) / 60);
      const s = Math.floor(seconds % 60);
      if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
      return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    return (
      <div className="bg-[#192D35] text-[#F4F2EA] rounded-xl p-5 border border-[#253D47]">
        <audio key={audioUrl} ref={audioRef} src={audioUrl} preload="auto" playsInline />

        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#243C46] border border-[#32515E] flex items-center justify-center text-[#A9BDAE] shrink-0">
              <Headphones className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A9BDAE]">
                Lecture Recording
              </p>
              <h4 className="font-heading text-sm font-semibold text-white truncate">
                {lectureTitle}
              </h4>
            </div>
          </div>

          <div className="text-xs font-mono text-[#C5D1CC] bg-[#13232A] px-2.5 py-1 rounded-md border border-[#253D47] self-start sm:self-auto shrink-0">
            <span className="text-[#D6A875]">{formatTime(currentTime)}</span>
            <span className="mx-1 text-[#66746F]">/</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Scrubber */}
        <div className="mb-4">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Seek lecture audio"
            className="academic-range w-full h-1.5 rounded-full cursor-pointer"
            style={{
              background: `linear-gradient(to right, #D6A875 ${progressPct}%, #2B4550 ${progressPct}%)`,
            }}
          />
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => skipTime(-10)}
              className="p-2 rounded-lg text-[#C5D1CC] hover:text-white hover:bg-[#243C46] transition-colors cursor-pointer"
              title="Rewind 10 seconds"
              aria-label="Rewind 10 seconds"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-[#F4F2EA] hover:bg-white text-[#192D35] flex items-center justify-center transition-colors cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => skipTime(10)}
              className="p-2 rounded-lg text-[#C5D1CC] hover:text-white hover:bg-[#243C46] transition-colors cursor-pointer"
              title="Forward 10 seconds"
              aria-label="Forward 10 seconds"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-[#243C46] hover:bg-[#2E4B57] text-[#F4F2EA] border border-[#32515E] transition-colors cursor-pointer"
              title="Change playback speed"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-lg text-[#C5D1CC] hover:text-white hover:bg-[#243C46] transition-colors cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[#D6A875]" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }
);
