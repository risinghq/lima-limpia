'use client';

import { useEffect, useRef, useState } from 'react';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  className?: string;
}

const PERCENT_SCALE = 100;
const LOW_VOLUME_THRESHOLD = 0.5;

function VolumeIcon({ isMuted, volume }: { isMuted: boolean; volume: number }) {
  if (isMuted || volume === 0) {
    return (
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <polygon points="11,5 6,9 2,9 2,15 6,15 11,19 11,5" />
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </svg>
    );
  }

  if (volume < LOW_VOLUME_THRESHOLD) {
    return (
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <polygon points="11,5 6,9 2,9 2,15 6,15 11,19 11,5" />
        <path d="M15.54,8.46a5,5,0,0,1,0,7.07" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <polygon points="11,5 6,9 2,9 2,15 6,15 11,19 11,5" />
      <path d="M15.54,8.46a5,5,0,0,1,0,7.07" />
      <path d="M19.07,4.93a10,10,0,0,1,0,14.14" />
    </svg>
  );
}

function formatTime(time: number) {
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function VideoPlayer({ src, poster, className = '' }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const updateTime = () => setCurrentTime(video.currentTime);
    const updateDuration = () => setDuration(video.duration);
    const updatePlayingState = () => setIsPlaying(!video.paused);

    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('loadedmetadata', updateDuration);
    video.addEventListener('play', updatePlayingState);
    video.addEventListener('pause', updatePlayingState);
    video.addEventListener('ended', updatePlayingState);

    return () => {
      video.removeEventListener('timeupdate', updateTime);
      video.removeEventListener('loadedmetadata', updateDuration);
      video.removeEventListener('play', updatePlayingState);
      video.removeEventListener('pause', updatePlayingState);
      video.removeEventListener('ended', updatePlayingState);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const time = (Number.parseFloat(event.target.value) / PERCENT_SCALE) * duration;
    video.currentTime = time;
    setCurrentTime(time);
  };

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const newVolume = Number.parseFloat(event.target.value);
    video.volume = newVolume;
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (isMuted) {
      video.volume = volume > 0 ? volume : 1;
      setIsMuted(false);
    } else {
      video.volume = 0;
      setIsMuted(true);
    }
  };

  return (
    <div className={`overflow-hidden rounded-lg bg-card ${className}`} style={{ touchAction: 'manipulation' }}>
      <div className="relative bg-black">
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- the external source has no caption track and no transcript is available. */}
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          className="h-auto w-full"
          crossOrigin=""
          playsInline={true}
          onClick={togglePlay}
        />
      </div>
      <div className="border-t bg-card">
        <div className="px-4 pt-3 pb-2">
          <input
            type="range"
            min="0"
            max="100"
            value={duration ? (currentTime / duration) * PERCENT_SCALE : 0}
            onChange={handleSeek}
            className="video-progress-slider h-1.5 w-full cursor-pointer appearance-none rounded-full bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            aria-label="Posición del video"
            style={{ touchAction: 'manipulation' }}
          />
        </div>
        <div className="flex items-center justify-between px-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground transition-[background-color,scale] duration-150 ease-out-quad hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:scale-[0.97]"
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              style={{ touchAction: 'manipulation' }}
            >
              {isPlaying ? (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="7,4 19,12 7,20" />
                </svg>
              )}
            </button>

            <span className="min-w-[80px] text-[13px] font-medium text-muted-foreground tabular-nums">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground transition-[background-color,scale] duration-150 ease-out-quad hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:scale-[0.97]"
                aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                style={{ touchAction: 'manipulation' }}
              >
                <VolumeIcon isMuted={isMuted} volume={volume} />
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="video-volume-slider h-1.5 w-20 cursor-pointer appearance-none rounded-full bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
                aria-label="Volumen"
                style={{ touchAction: 'manipulation' }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
