"use client";

import { useEffect, useRef, useState, useCallback, MouseEvent as ReactMouseEvent, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Hls from 'hls.js';
import {
    Play, Pause, Volume2, VolumeX, Maximize, Minimize,
    PictureInPicture, Loader2, Settings,
    ChevronRight, ChevronLeft, Check, Captions, Gauge, Layers, Forward,
    Monitor, Camera, ZoomIn, RotateCw, RotateCcw, SkipBack, SkipForward, Keyboard,
    Sparkles, ArrowLeft, ArrowRight
} from 'lucide-react';
import { saveToHistory, getMediaHistory } from '@/utils/localStorage';
import { getTIDBSegments, TIDBSegments } from "@/utils/tidb";

const hexToRgba = (hex: string, opacity: number) => {
    let r = 0, g = 0, b = 0;
    if (hex.length === 4) {
        r = parseInt(hex[1] + hex[1], 16);
        g = parseInt(hex[2] + hex[2], 16);
        b = parseInt(hex[3] + hex[3], 16);
    } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
    }
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

interface Subtitle {
    url: string;
    lang: string;
}

export default function Player({
    sourceUrl,
    title,
    subtitles,
    mediaInfo,
    episodes,
    className
}: {
    sourceUrl: string;
    title: string;
    subtitles?: Subtitle[];
    mediaInfo?: {
        id: string;
        name?: string;
        posterImage?: string;
        type?: string;
        quality?: string;
        episodeId?: string;
        isAnime?: boolean;
        imdbId?: string;
        season?: number;
        episode?: number;
    };
    episodes?: Array<{ id: string; number: number; title?: string }>;
    className?: string;
}) {
    const router = useRouter();
    const videoContainerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const lastSaveRef = useRef<number>(Date.now());
    const hasSoughtRef = useRef<boolean>(false);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isWaiting, setIsWaiting] = useState(true);
    const [controlsVisible, setControlsVisible] = useState(true);
    const [hasSoughtToInitialTime, setHasSoughtToInitialTime] = useState(false);
    const [hoveringControls, setHoveringControls] = useState(false);
    const [isDraggingSeek, setIsDraggingSeek] = useState(false);
    const [isDraggingVolume, setIsDraggingVolume] = useState(false);

    // Settings States
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsView, setSettingsView] = useState<'main' | 'speed' | 'quality' | 'zoom'>('main');

    // Caption settings
    const [captionStyle, setCaptionStyle] = useState({
        color: '#ffffff',
        backgroundColor: '#000000',
        backgroundOpacity: 0.75,
        fontSize: 16,
    });
    const [qualities, setQualities] = useState<{ height: number, level: number }[]>([]);
    const [currentQuality, setCurrentQuality] = useState<number>(-1);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [activeSubtitle, setActiveSubtitle] = useState<string>('Off');
    const settingsRef = useRef<HTMLDivElement>(null);

    // TIDB (Intro Database) state
    const [tidbSegments, setTidbSegments] = useState<TIDBSegments | null>(null);
    const [currentSegment, setCurrentSegment] = useState<string | null>(null);

    // New feature states
    const [aspectRatioMode, setAspectRatioMode] = useState<'auto' | 'fill' | 'contain'>('auto');
    const [zoomLevel, setZoomLevel] = useState(1);
    const [showKeyboardHint, setShowKeyboardHint] = useState(false);
    const [doubleTapZone, setDoubleTapZone] = useState<'left' | 'right' | null>(null);
    const lastTapRef = useRef<{ time: number; zone: 'left' | 'right' } | null>(null);
    const videoDimensionsRef = useRef<{ width: number; height: number } | null>(null);

    // Separate captions menu state
    const [captionsMenuOpen, setCaptionsMenuOpen] = useState(false);
    const [captionsMenuView, setCaptionsMenuView] = useState<'main' | 'customize'>('main');
    const captionsMenuRef = useRef<HTMLDivElement>(null);

    // Next episode button state
    const [showNextEpisode, setShowNextEpisode] = useState(false);
    const [isNavigatingNext, setIsNavigatingNext] = useState(false);

    // Segment tooltip state
    const [hoveredSegment, setHoveredSegment] = useState<{ type: string } | null>(null);
    const [mousePosition, setMousePosition] = useState<{ x: number; y: number } | null>(null);
    const [progressBarWidth, setProgressBarWidth] = useState(0);
    const progressBarRef = useRef<HTMLDivElement>(null);

    // Smart aspect ratio detection
    const getAspectRatioMode = useCallback((videoWidth: number, videoHeight: number) => {
        const ratio = videoWidth / videoHeight;
        if (ratio >= 1.6 && ratio <= 1.85) return 'fill'; // 16:9 range
        if (ratio > 1.85) return 'contain'; // Cinematic
        if (ratio < 1.4) return 'contain'; // Mobile/tall
        return 'fill';
    }, []);

    // Detect video dimensions and set aspect ratio mode
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) return;

        const dimensions = { width: video.videoWidth, height: video.videoHeight };
        videoDimensionsRef.current = dimensions;

        // Only auto-detect if currently in auto mode
        if (aspectRatioMode === 'auto') {
            const mode = getAspectRatioMode(dimensions.width, dimensions.height);
            setAspectRatioMode(mode);
        }
    }, [getAspectRatioMode]); // Remove aspectRatioMode from dependencies to prevent overriding manual changes

    // Detect if video is in last 5 minutes
    useEffect(() => {
        if (duration > 0) {
            const last5Minutes = duration - 300; // 300 seconds = 5 minutes
            setShowNextEpisode(currentTime >= last5Minutes);
        }
    }, [currentTime, duration]);

    // Skip to end of current segment
    const skipSegment = () => {
        const video = videoRef.current;
        if (!video || !currentSegment || !tidbSegments) return;

        let targetTime = 0;
        if (currentSegment === 'intro' && tidbSegments.intro) {
            targetTime = tidbSegments.intro.end_sec;
        } else if (currentSegment === 'recap' && tidbSegments.recap) {
            targetTime = tidbSegments.recap.end_sec;
        } else if (currentSegment === 'outro' && tidbSegments.outro) {
            targetTime = tidbSegments.outro.end_sec;
        }

        if (targetTime > 0) {
            video.currentTime = targetTime;
        }
    };

    // Quick seek functions
    const seekBackward = () => {
        if (videoRef.current) {
            videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
        }
    };

    const seekForward = () => {
        if (videoRef.current) {
            videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 30);
        }
    };

    // Screenshot capture
    const captureScreenshot = () => {
        const video = videoRef.current;
        if (!video) return;

        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.drawImage(video, 0, 0);
            const link = document.createElement('a');
            link.download = `screenshot-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        }
    };

    // Double-tap seeking
    const handleVideoTap = (e: ReactMouseEvent<HTMLVideoElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const zone = x < rect.width / 2 ? 'left' : 'right';
        const now = Date.now();
        const lastTap = lastTapRef.current;

        if (lastTap && now - lastTap.time < 300 && lastTap.zone === zone) {
            // Double tap detected
            setDoubleTapZone(zone);
            if (zone === 'left') {
                seekBackward();
            } else {
                seekForward();
            }
            setTimeout(() => setDoubleTapZone(null), 500);
            lastTapRef.current = null;
        } else {
            lastTapRef.current = { time: now, zone };
        }
    };

    // Initialize HLS
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !sourceUrl) return;

        let hls = hlsRef.current;

        const initPlayer = () => {
            if (Hls.isSupported()) {
                if (hls) hls.destroy();
                hls = new Hls({
                    maxMaxBufferLength: 60,
                    enableWorker: true,
                });
                hlsRef.current = hls;

                hls.loadSource(sourceUrl);
                hls.attachMedia(video);

                hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                    const availableQualities = data.levels.map((l, index) => ({ height: l.height, level: index }));
                    const uniqueQualities = availableQualities
                        .filter((v, i, a) => a.findIndex(t => (t.height === v.height)) === i)
                        .sort((a, b) => b.height - a.height);
                    setQualities(uniqueQualities);

                    // Try to auto-play when ready
                    video.play().catch(e => console.log("Autoplay blocked:", e));
                });

                hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
                    setCurrentQuality(hls?.autoLevelEnabled ? -1 : data.level);
                });

                hls.on(Hls.Events.ERROR, (event, data) => {
                    console.error("HLS Error", data);
                    if (data.fatal) {
                        switch (data.type) {
                            case Hls.ErrorTypes.NETWORK_ERROR:
                                hls?.startLoad();
                                break;
                            case Hls.ErrorTypes.MEDIA_ERROR:
                                hls?.recoverMediaError();
                                break;
                            default:
                                hls?.destroy();
                                break;
                        }
                    }
                });
            } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                // For Safari
                video.src = sourceUrl;
                video.addEventListener('loadedmetadata', () => {
                    video.play().catch(e => console.log("Autoplay blocked:", e));
                });
            }
        };

        initPlayer();

        return () => {
            if (hls) hls.destroy();
        };
    }, [sourceUrl]);

    // Fetch TIDB segments
    useEffect(() => {
        console.log("[TIDB] Checking if we can fetch segments:", {
            imdbId: mediaInfo?.imdbId,
            season: mediaInfo?.season,
            episode: mediaInfo?.episode,
            isAnime: mediaInfo?.isAnime
        });

        if (mediaInfo?.imdbId && mediaInfo?.season && mediaInfo?.episode && !mediaInfo?.isAnime) {
            console.log("[TIDB] Fetching segments for:", mediaInfo.imdbId, "S", mediaInfo.season, "E", mediaInfo.episode);
            getTIDBSegments(mediaInfo.imdbId, mediaInfo.season, mediaInfo.episode)
                .then(segments => {
                    console.log("[TIDB] Segments fetched:", segments);
                    setTidbSegments(segments);
                })
                .catch(err => console.error("[TIDB] Failed to fetch segments:", err));
        }
    }, [mediaInfo?.imdbId, mediaInfo?.season, mediaInfo?.episode, mediaInfo?.isAnime]);

    // Check if current time is in a TIDB segment
    useEffect(() => {
        if (!tidbSegments || !videoRef.current) return;

        const video = videoRef.current;
        console.log('[TIDB] Segment checking started with segments:', tidbSegments);

        const checkSegment = () => {
            const time = video.currentTime;
            let segment: string | null = null;

            console.log('[TIDB] Checking time:', time, 'against segments:', {
                intro: tidbSegments.intro ? `${tidbSegments.intro.start_sec}-${tidbSegments.intro.end_sec}` : null,
                recap: tidbSegments.recap ? `${tidbSegments.recap.start_sec}-${tidbSegments.recap.end_sec}` : null,
                outro: tidbSegments.outro ? `${tidbSegments.outro.start_sec}-${tidbSegments.outro.end_sec}` : null,
            });

            if (tidbSegments.intro && time >= tidbSegments.intro.start_sec && time <= tidbSegments.intro.end_sec) {
                segment = 'intro';
                console.log('[TIDB] In intro segment');
            } else if (tidbSegments.recap && time >= tidbSegments.recap.start_sec && time <= tidbSegments.recap.end_sec) {
                segment = 'recap';
                console.log('[TIDB] In recap segment');
            } else if (tidbSegments.outro && time >= tidbSegments.outro.start_sec && time <= tidbSegments.outro.end_sec) {
                segment = 'outro';
                console.log('[TIDB] In outro segment');
            }

            if (segment !== currentSegment) {
                console.log('[TIDB] Segment changed:', currentSegment, '->', segment);
            }
            setCurrentSegment(segment);
        };

        checkSegment();
        const interval = setInterval(checkSegment, 500);

        return () => clearInterval(interval);
    }, [tidbSegments]);

    // Restore history
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !mediaInfo?.id || hasSoughtToInitialTime || isWaiting) return;

        const history = getMediaHistory(mediaInfo.id);
        if (history && history.episodeId === mediaInfo.episodeId && history.timestamp > 5) {
            // Seek if there's history
            video.currentTime = history.timestamp;
            setHasSoughtToInitialTime(true);
            hasSoughtRef.current = true;
        } else {
            setHasSoughtToInitialTime(true);
            hasSoughtRef.current = true;
        }
    }, [mediaInfo, hasSoughtToInitialTime, isWaiting]);

    // Video Event Listeners
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const onTimeUpdate = () => {
            setCurrentTime(video.currentTime);
            // Save history every 10 seconds, but ONLY after initial seek to avoid zero'ing out
            const now = Date.now();
            if (mediaInfo?.id && hasSoughtRef.current && now - lastSaveRef.current > 10000) {
                saveToHistory({
                    id: mediaInfo.id,
                    name: mediaInfo.name || title,
                    posterImage: mediaInfo.posterImage || 'https://fakeimg.pl/400x600/282828/eae0d0/?text=No+Cover',
                    type: mediaInfo.type || 'Movie',
                    quality: mediaInfo.quality,
                    episodeId: mediaInfo.episodeId,
                    timestamp: video.currentTime,
                    duration: video.duration || 0,
                    updatedAt: Date.now(),
                    isAnime: mediaInfo.isAnime || false,
                });
                window.dispatchEvent(new Event('kemi_history_update'));
                lastSaveRef.current = now;
            }
        };
        const onDurationChange = () => setDuration(video.duration);
        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);
        const onWaiting = () => setIsWaiting(true);
        const onCanPlay = () => setIsWaiting(false);
        const onVolumeChange = () => {
            setVolume(video.volume);
            setIsMuted(video.muted);
        };

        video.addEventListener('timeupdate', onTimeUpdate);
        video.addEventListener('durationchange', onDurationChange);
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);
        video.addEventListener('waiting', onWaiting);
        video.addEventListener('canplay', onCanPlay);
        video.addEventListener('volumechange', onVolumeChange);

        return () => {
            video.removeEventListener('timeupdate', onTimeUpdate);
            video.removeEventListener('durationchange', onDurationChange);
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
            video.removeEventListener('waiting', onWaiting);
            video.removeEventListener('canplay', onCanPlay);
            video.removeEventListener('volumechange', onVolumeChange);
        };
    }, [mediaInfo, title]);

    // Unmount & Leave hooks to ensure time is saved securely
    useEffect(() => {
        const handleUnloadSave = () => {
            if (videoRef.current && mediaInfo?.id && hasSoughtRef.current) {
                // If it's a very short initial time, don't overwrite just in case
                if (videoRef.current.currentTime > 2) {
                    saveToHistory({
                        id: mediaInfo.id,
                        name: mediaInfo.name || title,
                        posterImage: mediaInfo.posterImage || 'https://fakeimg.pl/400x600/282828/eae0d0/?text=No+Cover',
                        type: mediaInfo.type || 'Movie',
                        quality: mediaInfo.quality,
                        episodeId: mediaInfo.episodeId,
                        timestamp: videoRef.current.currentTime,
                        duration: videoRef.current.duration || 0,
                        updatedAt: Date.now(),
                        isAnime: mediaInfo.isAnime || false,
                    });
                    window.dispatchEvent(new Event('kemi_history_update'));
                }
            }
        };

        window.addEventListener('beforeunload', handleUnloadSave);
        return () => {
            handleUnloadSave();
            window.removeEventListener('beforeunload', handleUnloadSave);
        };
    }, [mediaInfo, title]);

    // Fullscreen Listeners
    useEffect(() => {
        const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    }, []);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            // Ignore if typing in input
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

            const video = videoRef.current;
            if (!video) return;

            switch (e.key.toLowerCase()) {
                case ' ':
                case 'k':
                    e.preventDefault();
                    togglePlay();
                    break;
                case 'arrowleft':
                    e.preventDefault();
                    seekBackward();
                    break;
                case 'arrowright':
                    e.preventDefault();
                    seekForward();
                    break;
                case 'arrowup':
                    e.preventDefault();
                    video.volume = Math.min(1, video.volume + 0.1);
                    break;
                case 'arrowdown':
                    e.preventDefault();
                    video.volume = Math.max(0, video.volume - 0.1);
                    break;
                case 'm':
                    e.preventDefault();
                    toggleMute();
                    break;
                case 'f':
                    e.preventDefault();
                    toggleFullscreen();
                    break;
                case 'c':
                    e.preventDefault();
                    captureScreenshot();
                    break;
                case '?':
                    e.preventDefault();
                    setShowKeyboardHint(!showKeyboardHint);
                    break;
                case ',':
                    e.preventDefault();
                    video.currentTime = Math.max(0, video.currentTime - 0.04); // Frame by frame back
                    break;
                case '.':
                    e.preventDefault();
                    video.currentTime = Math.min(video.duration, video.currentTime + 0.04); // Frame by frame forward
                    break;
            }
        };

        document.addEventListener('keydown', handleKeyPress);
        return () => document.removeEventListener('keydown', handleKeyPress);
    }, [showKeyboardHint]);

    // Controls Auto-Hide
    const showControls = useCallback(() => {
        setControlsVisible(true);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);

        if (!hoveringControls && !isDraggingSeek && !isDraggingVolume && isPlaying) {
            controlsTimeoutRef.current = setTimeout(() => {
                setControlsVisible(false);
            }, 3000);
        }
    }, [hoveringControls, isDraggingSeek, isDraggingVolume, isPlaying]);

    useEffect(() => {
        showControls();
    }, [isPlaying, showControls]);

    // Update progress bar width on resize
    useEffect(() => {
        const updateWidth = () => {
            if (progressBarRef.current) {
                setProgressBarWidth(progressBarRef.current.offsetWidth);
            }
        };
        updateWidth();
        window.addEventListener('resize', updateWidth);
        return () => window.removeEventListener('resize', updateWidth);
    }, []);

    // Interactions
    const togglePlay = () => {
        if (videoRef.current) {
            if (isPlaying) videoRef.current.pause();
            else videoRef.current.play();
        }
    };

    const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!videoRef.current || !duration) return;
        setIsDraggingSeek(true);
        const rect = e.currentTarget.getBoundingClientRect();
        
        const updateSeek = (clientX: number) => {
            const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            if (videoRef.current) videoRef.current.currentTime = pos * duration;
        };
        
        updateSeek(e.clientX);

        const onPointerMove = (moveEv: PointerEvent) => updateSeek(moveEv.clientX);
        const onPointerUp = () => {
            setIsDraggingSeek(false);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
    };

    const handleVolumePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!videoRef.current) return;
        setIsDraggingVolume(true);
        const rect = e.currentTarget.getBoundingClientRect();
        
        const updateVolume = (clientX: number) => {
            const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            if (videoRef.current) {
                videoRef.current.volume = pos;
                videoRef.current.muted = pos === 0;
            }
        };

        updateVolume(e.clientX);

        const onPointerMove = (moveEv: PointerEvent) => updateVolume(moveEv.clientX);
        const onPointerUp = () => {
            setIsDraggingVolume(false);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
    };

    const toggleMute = () => {
        if (!videoRef.current) return;
        videoRef.current.muted = !isMuted;
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement && videoContainerRef.current) {
            videoContainerRef.current.requestFullscreen().catch(err => console.error(err));
        } else if (document.fullscreenElement) {
            document.exitFullscreen();
        }
    };

    const togglePiP = async () => {
        if (!videoRef.current) return;
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
            } else {
                await videoRef.current.requestPictureInPicture();
            }
        } catch (error) {
            console.error("PiP failed", error);
        }
    };

    const formatTime = (timeInSeconds: number) => {
        if (!timeInSeconds || isNaN(timeInSeconds)) return "0:00";
        const h = Math.floor(timeInSeconds / 3600);
        const m = Math.floor((timeInSeconds % 3600) / 60);
        const s = Math.floor(timeInSeconds % 60);
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    // Settings Menu Handlers
    useEffect(() => {
        const onClickOutside = (e: MouseEvent) => {
            if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
                setSettingsOpen(false);
                setTimeout(() => setSettingsView('main'), 200);
            }
        };
        if (settingsOpen) document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, [settingsOpen]);

    useEffect(() => {
        if (videoRef.current) {
            const tracks = Array.from(videoRef.current.textTracks);
            const active = tracks.find(t => t.mode === 'showing' && t.kind === 'subtitles');
            setActiveSubtitle(active ? active.label : 'Off');
        }
    }, [subtitles]);

    const changeQuality = (level: number) => {
        if (hlsRef.current) {
            hlsRef.current.currentLevel = level;
            setCurrentQuality(level);
        }
        setSettingsOpen(false);
        setTimeout(() => setSettingsView('main'), 200);
    };

    const changeSpeed = (speed: number) => {
        if (videoRef.current) {
            videoRef.current.playbackRate = speed;
            setPlaybackRate(speed);
        }
        setSettingsOpen(false);
        setTimeout(() => setSettingsView('main'), 200);
    };

    const changeSubtitle = (lang: string) => {
        if (videoRef.current) {
            Array.from(videoRef.current.textTracks).forEach((track) => {
                if (track.kind === 'subtitles') {
                    track.mode = track.label === lang ? 'showing' : 'hidden';
                }
            });
            setActiveSubtitle(lang);
        }
        setSettingsOpen(false);
        setTimeout(() => setSettingsView('main'), 200);
    };

    return (
        <div
            ref={videoContainerRef}
            className={className || "relative w-full aspect-video bg-black group overflow-hidden flex items-center justify-center font-sans"}
            onMouseMove={showControls}
            onMouseLeave={() => isPlaying && setControlsVisible(false)}
        >
            {/* Dynamic CSS for WebVTT native captions */}
            <style>{`
                video::cue {
                    color: ${captionStyle.color} !important;
                    background-color: ${hexToRgba(captionStyle.backgroundColor, captionStyle.backgroundOpacity)} !important;
                    font-size: ${captionStyle.fontSize}px !important;
                }
                @keyframes pulse-glow {
                    0%, 100% { box-shadow: 0 0 20px rgba(125, 165, 255, 0.3); }
                    50% { box-shadow: 0 0 40px rgba(125, 165, 255, 0.6); }
                }
                @keyframes slide-in-right {
                    from { opacity: 0; transform: translateX(20px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes bounce-in {
                    0% { transform: scale(0.8); opacity: 0; }
                    50% { transform: scale(1.05); }
                    100% { transform: scale(1); opacity: 1; }
                }
                .animate-slide-in-right {
                    animation: slide-in-right 0.3s ease-out;
                }
                .animate-bounce-in {
                    animation: bounce-in 0.3s ease-out;
                }
                .glassmorphism {
                    background: rgba(0, 0, 0, 0.7);
                    backdrop-filter: blur(20px);
                    -webkit-backdrop-filter: blur(20px);
                }
            `}</style>

            {/* The Video Element */}
            <video
                ref={videoRef}
                className={`w-full h-full bg-black ${aspectRatioMode === 'fill' ? 'object-cover' : 'object-contain'}`}
                onClick={(e) => {
                    handleVideoTap(e);
                    togglePlay();
                }}
                onDoubleClick={toggleFullscreen}
                crossOrigin="anonymous"
                playsInline
                style={{
                    transform: `scale(${zoomLevel})`,
                    transition: 'transform 0.3s ease, object-fit 0.3s ease',
                }}
            >
                {subtitles?.map((sub) => (
                    <track
                        key={sub.url}
                        src={sub.url}
                        kind={sub.lang.toLowerCase().includes('thumb') ? 'metadata' : 'subtitles'}
                        label={sub.lang}
                        default={sub.lang.toLowerCase() === 'english'}
                    />
                ))}
            </video>

            {/* Double-tap feedback overlays */}
            {doubleTapZone && (
                <div className={`absolute inset-0 flex items-center justify-center pointer-events-none z-10 animate-bounce-in`}>
                    <div className={`flex items-center gap-2 px-6 py-3 bg-black/70 backdrop-blur-md rounded-full text-white font-bold text-lg ${doubleTapZone === 'left' ? 'mr-auto ml-8' : 'ml-auto mr-8'}`}>
                        {doubleTapZone === 'left' ? <SkipBack className="w-6 h-6" /> : <SkipForward className="w-6 h-6" />}
                        <span>{doubleTapZone === 'left' ? '-10s' : '+30s'}</span>
                    </div>
                </div>
            )}

            {/* Loading Spinner */}
            {isWaiting && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="w-16 h-16 border-4 border-white/10 border-t-[#7DA5FF] rounded-full animate-spin" style={{ animation: 'pulse-glow 2s ease-in-out infinite' }} />
                </div>
            )}

            {/* Controls Overlay */}
            <div
                className={`absolute inset-0 pointer-events-none z-20 flex flex-col justify-end transition-all duration-500 ease-out ${controlsVisible ? 'translate-y-0' : 'translate-y-4 opacity-0'}`}
            >
                {/* Keyboard shortcuts hint overlay */}
                {showKeyboardHint && (
                    <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-sm rounded-2xl p-6 max-w-sm z-50 animate-bounce-in border border-white/10">
                        <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2">
                            <Keyboard className="w-5 h-5 text-[#7DA5FF]" />
                            Keyboard Shortcuts
                        </h3>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                            <div className="flex justify-between text-white/70"><span>Play/Pause</span><kbd className="bg-white/10 px-2 py-0.5 rounded">Space/K</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Seek -10s</span><kbd className="bg-white/10 px-2 py-0.5 rounded">←</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Seek +30s</span><kbd className="bg-white/10 px-2 py-0.5 rounded">→</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Volume +</span><kbd className="bg-white/10 px-2 py-0.5 rounded">↑</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Volume -</span><kbd className="bg-white/10 px-2 py-0.5 rounded">↓</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Mute</span><kbd className="bg-white/10 px-2 py-0.5 rounded">M</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Fullscreen</span><kbd className="bg-white/10 px-2 py-0.5 rounded">F</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Theater Mode</span><kbd className="bg-white/10 px-2 py-0.5 rounded">T</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Screenshot</span><kbd className="bg-white/10 px-2 py-0.5 rounded">C</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Frame -</span><kbd className="bg-white/10 px-2 py-0.5 rounded">,</kbd></div>
                            <div className="flex justify-between text-white/70"><span>Frame +</span><kbd className="bg-white/10 px-2 py-0.5 rounded">.</kbd></div>
                        </div>
                    </div>
                )}

                {/* Bottom Controls */}
                <div
                    className="w-full bg-black/70 pt-4 pb-4 px-4 sm:px-8 pointer-events-auto"
                    onMouseEnter={() => setHoveringControls(true)}
                    onMouseLeave={() => setHoveringControls(false)}
                >
                    {/* Title */}
                    <div className="text-white/90 font-bold text-lg mb-2 drop-shadow-md px-1 truncate max-w-2xl">
                        {title}
                    </div>

                    {/* Progress Bar with TIDB markers */}
                    <div
                        ref={progressBarRef}
                        className="w-full h-5 flex items-center cursor-pointer group/progress mb-2 relative touch-none"
                        onPointerDown={handleSeekPointerDown}
                        onMouseMove={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMousePosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                        }}
                        onMouseLeave={() => {
                            setHoveredSegment(null);
                            setMousePosition(null);
                        }}
                    >
                        {/* Segment tooltip */}
                        {hoveredSegment && mousePosition && (
                            <div
                                className="absolute px-3 py-1 bg-black/90 text-white text-xs font-semibold rounded-lg whitespace-nowrap pointer-events-none z-50 shadow-lg border border-white/10"
                                style={{ left: `${mousePosition.x}px`, top: `${mousePosition.y + 25}px`, transform: 'translateX(-50%)' }}
                            >
                                {hoveredSegment.type}
                            </div>
                        )}

                        {/* Timestamp tooltip */}
                        {mousePosition && !hoveredSegment && (
                            <div
                                className="absolute px-3 py-1 bg-black/90 text-white text-xs font-semibold rounded-lg whitespace-nowrap pointer-events-none z-50 shadow-lg border border-white/10"
                                style={{ left: `${mousePosition.x}px`, top: `${mousePosition.y + 25}px`, transform: 'translateX(-50%)' }}
                            >
                                {formatTime(Math.max(0, Math.min(duration, (mousePosition.x / (progressBarWidth || 1)) * duration)))}
                            </div>
                        )}
                        <div className={`w-full bg-white/20 rounded-full relative transition-[height] duration-200 ${isDraggingSeek ? 'h-2.5' : 'h-1.5 group-hover/progress:h-2.5'}`}>
                            {/* TIDB segment markers */}
                            {tidbSegments && (
                                <>
                                    {tidbSegments.intro && (
                                        <div
                                            className="absolute top-0 h-full bg-[#7DA5FF]/40 rounded-full cursor-pointer hover:bg-[#7DA5FF]/60 transition-colors"
                                            style={{
                                                left: `${(tidbSegments.intro.start_sec / duration) * 100}%`,
                                                width: `${((tidbSegments.intro.end_sec - tidbSegments.intro.start_sec) / duration) * 100}%`
                                            }}
                                            onMouseEnter={() => setHoveredSegment({ type: 'Intro' })}
                                        />
                                    )}
                                    {tidbSegments.recap && (
                                        <div
                                            className="absolute top-0 h-full bg-yellow-500/40 rounded-full cursor-pointer hover:bg-yellow-500/60 transition-colors"
                                            style={{
                                                left: `${(tidbSegments.recap.start_sec / duration) * 100}%`,
                                                width: `${((tidbSegments.recap.end_sec - tidbSegments.recap.start_sec) / duration) * 100}%`
                                            }}
                                            onMouseEnter={() => setHoveredSegment({ type: 'Recap' })}
                                        />
                                    )}
                                    {tidbSegments.outro && (
                                        <div
                                            className="absolute top-0 h-full bg-purple-500/40 rounded-full cursor-pointer hover:bg-purple-500/60 transition-colors"
                                            style={{
                                                left: `${(tidbSegments.outro.start_sec / duration) * 100}%`,
                                                width: `${((tidbSegments.outro.end_sec - tidbSegments.outro.start_sec) / duration) * 100}%`
                                            }}
                                            onMouseEnter={() => setHoveredSegment({ type: 'Outro' })}
                                        />
                                    )}
                                </>
                            )}
                            <div
                                className="absolute top-0 left-0 h-full bg-gradient-to-r from-[#7DA5FF] to-[#5c8fff] rounded-full will-change-[width] shadow-[0_0_10px_rgba(125,165,255,0.5)]"
                                style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                            >
                                {/* Thumb */}
                                <div className={`absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full transition-transform origin-center shadow-[0_0_15px_rgba(125,165,255,0.8)] translate-x-1/2 ${isDraggingSeek ? 'scale-100' : 'scale-0 group-hover/progress:scale-100'}`} />
                            </div>
                        </div>
                    </div>

                    {/* Toolbar */}
                    <div className="flex items-center justify-between mt-1 relative">

                        {/* Left Side Controls */}
                        <div className="flex items-center gap-3 sm:gap-4">
                            {/* Quick seek buttons */}
                            <button
                                onClick={seekBackward}
                                className="text-white hover:text-[#7DA5FF] hover:scale-110 active:scale-95 transition-all"
                                title="Seek back 10s"
                            >
                                <RotateCcw className="w-5 h-5" />
                            </button>

                            <button
                                onClick={togglePlay}
                                className="text-white hover:text-[#7DA5FF] hover:scale-110 active:scale-95 transition-all"
                            >
                                {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
                            </button>

                            <button
                                onClick={seekForward}
                                className="text-white hover:text-[#7DA5FF] hover:scale-110 active:scale-95 transition-all"
                                title="Seek forward 30s"
                            >
                                <RotateCw className="w-5 h-5" />
                            </button>

                            {/* Volume */}
                            <div className="flex items-center gap-2 group/vol">
                                <button
                                    onClick={toggleMute}
                                    className="text-white hover:text-[#7DA5FF] hover:scale-110 active:scale-95 transition-all"
                                >
                                    {isMuted || volume === 0 ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
                                </button>
                                <div
                                    className={`overflow-hidden transition-all duration-300 flex items-center h-8 cursor-pointer pr-2 touch-none ${isDraggingVolume ? 'w-24 opacity-100' : 'w-0 opacity-0 group-hover/vol:w-24 group-hover/vol:opacity-100'}`}
                                    onPointerDown={handleVolumePointerDown}
                                >
                                    <div className="w-full h-1.5 bg-white/20 rounded-full relative">
                                        <div
                                            className="absolute top-0 left-0 h-full bg-gradient-to-r from-[#7DA5FF] to-[#5c8fff] rounded-full"
                                            style={{ width: `${isMuted ? 0 : Math.max(0, Math.min(100, volume * 100))}%` }}
                                        >
                                            <div className={`absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full translate-x-1/2 transition-transform ${isDraggingVolume ? 'scale-100' : 'scale-0 group-hover/vol:scale-100'}`} />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Time Display */}
                            <div className={`text-white/80 text-sm font-medium tracking-wide font-mono select-none transition-all duration-300 ${isDraggingVolume ? 'ml-0' : '-ml-2'}`}>
                                {formatTime(currentTime)} <span className="text-white/30 mx-1">/</span> {formatTime(duration)}
                            </div>
                        </div>

                        {/* Right Side Controls */}
                        <div className="flex items-center gap-3 sm:gap-4 relative" ref={settingsRef}>
                            {/* Screenshot */}
                            <button
                                onClick={captureScreenshot}
                                className="text-white/70 hover:text-white hover:scale-110 active:scale-95 transition-all hidden sm:block"
                                title="Screenshot"
                            >
                                <Camera className="w-5 h-5" />
                            </button>

                            {/* Aspect Ratio Toggle */}
                            <button
                                onClick={() => {
                                    if (aspectRatioMode === 'auto') setAspectRatioMode('fill');
                                    else if (aspectRatioMode === 'fill') setAspectRatioMode('contain');
                                    else setAspectRatioMode('auto');
                                }}
                                className={`transition-all hover:scale-110 active:scale-95 hidden sm:block ${aspectRatioMode !== 'auto' ? 'text-[#7DA5FF]' : 'text-white/70 hover:text-white'}`}
                                title={`Aspect ratio: ${aspectRatioMode}`}
                            >
                                <RotateCw className="w-5 h-5" />
                            </button>

                            {/* Settings Menu */}
                            {settingsOpen && (
                                <div className="absolute bottom-full right-0 mb-4 w-72 glassmorphism border border-white/10 rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] overflow-hidden z-50 animate-bounce-in">
                                    {settingsView === 'main' && (
                                        <div className="p-2 flex flex-col">
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('quality'); }} className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-white/10 transition-colors text-white group">
                                                <div className="flex items-center gap-3"><Layers className="w-4 h-4 text-[#7DA5FF] group-hover:scale-110 transition-transform" /> <span className="text-sm font-medium">Quality</span></div>
                                                <div className="flex items-center gap-2"><span className="text-xs text-[#7DA5FF] font-semibold uppercase">{currentQuality === -1 ? 'Auto' : `${qualities.find(q => q.level === currentQuality)?.height}p`}</span><ChevronRight className="w-4 h-4 text-white/50" /></div>
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('speed'); }} className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-white/10 transition-colors text-white group">
                                                <div className="flex items-center gap-3"><Gauge className="w-4 h-4 text-[#7DA5FF] group-hover:scale-110 transition-transform" /> <span className="text-sm font-medium">Speed</span></div>
                                                <div className="flex items-center gap-2"><span className="text-xs text-[#7DA5FF] font-semibold">{playbackRate === 1 ? 'Normal' : `${playbackRate}x`}</span><ChevronRight className="w-4 h-4 text-white/50" /></div>
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('zoom'); }} className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-white/10 transition-colors text-white group">
                                                <div className="flex items-center gap-3"><ZoomIn className="w-4 h-4 text-[#7DA5FF] group-hover:scale-110 transition-transform" /> <span className="text-sm font-medium">Zoom</span></div>
                                                <div className="flex items-center gap-2"><span className="text-xs text-[#7DA5FF] font-semibold">{zoomLevel}x</span><ChevronRight className="w-4 h-4 text-white/50" /></div>
                                            </button>
                                            {subtitles && subtitles.filter(s => !s.lang.toLowerCase().includes('thumb')).length > 0 && (
                                                <button onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); setCaptionsMenuOpen(true); setCaptionsMenuView('main'); }} className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-white/10 transition-colors text-white group">
                                                    <div className="flex items-center gap-3"><Captions className="w-4 h-4 text-[#7DA5FF] group-hover:scale-110 transition-transform" /> <span className="text-sm font-medium">Captions</span></div>
                                                    <div className="flex items-center gap-2"><span className="text-xs text-[#7DA5FF] font-semibold truncate max-w-[80px]">{activeSubtitle}</span><ChevronRight className="w-4 h-4 text-white/50" /></div>
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {settingsView === 'quality' && (
                                        <div className="flex flex-col max-h-64 overflow-y-auto custom-scrollbar">
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('main'); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-bold text-white border-b border-white/10 hover:bg-white/5 transition-colors sticky top-0 glassmorphism z-10">
                                                <ChevronLeft className="w-4 h-4" /> Quality
                                            </button>
                                            <div className="p-2">
                                                <button onClick={(e) => { e.stopPropagation(); changeQuality(-1); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${currentQuality === -1 ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                    Auto {currentQuality === -1 && <Check className="w-4 h-4" />}
                                                </button>
                                                {qualities.map(q => (
                                                    <button key={q.level} onClick={(e) => { e.stopPropagation(); changeQuality(q.level); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${currentQuality === q.level ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                        {q.height}p {currentQuality === q.level && <Check className="w-4 h-4" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {settingsView === 'speed' && (
                                        <div className="flex flex-col max-h-64 overflow-y-auto custom-scrollbar">
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('main'); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-bold text-white border-b border-white/10 hover:bg-white/5 transition-colors sticky top-0 glassmorphism z-10">
                                                <ChevronLeft className="w-4 h-4" /> Playback Speed
                                            </button>
                                            <div className="p-2">
                                                {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(speed => (
                                                    <button key={speed} onClick={(e) => { e.stopPropagation(); changeSpeed(speed); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${playbackRate === speed ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                        {speed === 1 ? 'Normal' : `${speed}x`} {playbackRate === speed && <Check className="w-4 h-4" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {settingsView === 'speed' && (
                                        <div className="flex flex-col max-h-64 overflow-y-auto custom-scrollbar">
                                            <button onClick={(e) => { e.stopPropagation(); setSettingsView('main'); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-bold text-white border-b border-white/10 hover:bg-white/5 transition-colors sticky top-0 glassmorphism z-10">
                                                <ChevronLeft className="w-4 h-4" /> Playback Speed
                                            </button>
                                            <div className="p-2">
                                                {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(speed => (
                                                    <button key={speed} onClick={(e) => { e.stopPropagation(); changeSpeed(speed); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${playbackRate === speed ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                        {speed === 1 ? 'Normal' : `${speed}x`} {playbackRate === speed && <Check className="w-4 h-4" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Subtitles shortcut if exist */}
                            {subtitles && subtitles.filter(s => !s.lang.toLowerCase().includes('thumb')).length > 0 && (
                                <>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setCaptionsMenuOpen(!captionsMenuOpen);
                                            setCaptionsMenuView('main');
                                            setSettingsOpen(false);
                                        }}
                                        className={`transition-all hover:scale-110 active:scale-95 hidden sm:block ${captionsMenuOpen ? 'text-[#7DA5FF]' : 'text-white/70 hover:text-white'}`}
                                        title="Subtitles"
                                    >
                                        <Captions className="w-5 h-5" />
                                    </button>

                                    {/* Separate Captions Menu */}
                                    {captionsMenuOpen && (
                                        <div className="absolute bottom-full right-0 mb-4 w-72 glassmorphism border border-white/10 rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] overflow-hidden z-50 animate-bounce-in" ref={captionsMenuRef}>
                                            {captionsMenuView === 'main' && (
                                                <div className="flex flex-col max-h-64 overflow-y-auto custom-scrollbar">
                                                    <div className="p-2">
                                                        <button onClick={(e) => { e.stopPropagation(); changeSubtitle('Off'); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${activeSubtitle === 'Off' ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                            Off {activeSubtitle === 'Off' && <Check className="w-4 h-4" />}
                                                        </button>
                                                        {subtitles?.filter(s => !s.lang.toLowerCase().includes('thumb')).map(sub => (
                                                            <button key={sub.lang} onClick={(e) => { e.stopPropagation(); changeSubtitle(sub.lang); }} className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-colors text-sm ${activeSubtitle === sub.lang ? 'text-[#7DA5FF] bg-[#7DA5FF]/10 font-bold' : 'text-white hover:bg-white/10'}`}>
                                                                {sub.lang} {activeSubtitle === sub.lang && <Check className="w-4 h-4" />}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="border-t border-white/10 mt-1 p-2">
                                                        <button onClick={(e) => { e.stopPropagation(); setCaptionsMenuView('customize'); }} className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/10 transition-colors text-white">
                                                            <span className="text-sm font-medium">Customize</span>
                                                            <ChevronRight className="w-4 h-4 text-white/50" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {captionsMenuView === 'customize' && (
                                                <div className="flex flex-col max-h-64 overflow-y-auto custom-scrollbar pb-2">
                                                    <button onClick={(e) => { e.stopPropagation(); setCaptionsMenuView('main'); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-bold text-white border-b border-white/10 hover:bg-white/5 transition-colors sticky top-0 glassmorphism z-10">
                                                        <ChevronLeft className="w-4 h-4" /> Customize
                                                    </button>
                                                    <div className="px-4 py-3 flex flex-col gap-6">
                                                        {/* Text Color */}
                                                        <div>
                                                            <div className="flex justify-between items-center">
                                                                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Text Color</p>
                                                                <label className="w-6 h-6 rounded-full border-2 border-white/20 overflow-hidden cursor-pointer shadow-sm relative" title="Custom color">
                                                                    <input type="color" value={captionStyle.color} onChange={e => setCaptionStyle({ ...captionStyle, color: e.target.value })} className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                                                                    <div className="w-full h-full pointer-events-none" style={{ backgroundColor: captionStyle.color }} />
                                                                </label>
                                                            </div>
                                                        </div>

                                                        {/* BG Color */}
                                                        <div>
                                                            <div className="flex justify-between items-center">
                                                                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Background</p>
                                                                <label className="w-6 h-6 rounded-full border-2 border-white/20 overflow-hidden cursor-pointer shadow-sm relative" title="Custom background">
                                                                    <input type="color" value={captionStyle.backgroundColor} onChange={e => setCaptionStyle({ ...captionStyle, backgroundColor: e.target.value })} className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                                                                    <div className="w-full h-full pointer-events-none" style={{ backgroundColor: captionStyle.backgroundColor }} />
                                                                </label>
                                                            </div>
                                                        </div>

                                                        {/* Background Opacity */}
                                                        <div>
                                                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex justify-between">
                                                                <span>Opacity</span> <span className="text-[#7DA5FF]">{Math.round(captionStyle.backgroundOpacity * 100)}%</span>
                                                            </p>
                                                            <input type="range" min="0" max="1" step="0.05" value={captionStyle.backgroundOpacity} onChange={e => setCaptionStyle({ ...captionStyle, backgroundOpacity: parseFloat(e.target.value) })} className="w-full accent-[#7DA5FF] cursor-pointer h-1 bg-white/20 rounded-full appearance-none outline-none" />
                                                        </div>

                                                        {/* Font Size */}
                                                        <div>
                                                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex justify-between">
                                                                <span>Text Size</span> <span className="text-[#7DA5FF]">{captionStyle.fontSize}px</span>
                                                            </p>
                                                            <input type="range" min="12" max="40" step="1" value={captionStyle.fontSize} onChange={e => setCaptionStyle({ ...captionStyle, fontSize: parseInt(e.target.value) })} className="w-full accent-[#7DA5FF] cursor-pointer h-1 bg-white/20 rounded-full appearance-none outline-none" />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Settings Button */}
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (!settingsOpen) setSettingsView('main');
                                    setSettingsOpen(!settingsOpen);
                                }}
                                className={`transition-all hover:scale-110 active:scale-95 hover:rotate-45 duration-300 ${settingsOpen ? 'text-[#7DA5FF] rotate-45' : 'text-white/70 hover:text-white'}`}
                                title="Settings"
                            >
                                <Settings className="w-5 h-5" />
                            </button>

                            {/* PIP */}
                            <button
                                onClick={(e) => { e.stopPropagation(); togglePiP(); }}
                                className="text-white/70 hover:text-white hover:scale-110 active:scale-95 transition-all hidden sm:block"
                                title="Picture-in-Picture"
                            >
                                <PictureInPicture className="w-5 h-5" />
                            </button>

                            {/* Fullscreen */}
                            <button
                                onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
                                className="text-white/70 hover:text-white hover:scale-110 active:scale-95 transition-all"
                                title="Fullscreen"
                            >
                                {isFullscreen ? <Minimize className="w-6 h-6" /> : <Maximize className="w-6 h-6" />}
                            </button>
                        </div>

                    </div>
                </div>
            </div>

            {/* Action Buttons (Skip segment / Next episode) - Animates with controls but stays visible */}
            <div
                className={`absolute bottom-4 right-4 sm:bottom-21 sm:right-8 z-30 pointer-events-auto transition-all duration-500 ease-out ${controlsVisible ? 'translate-y-0' : 'translate-y-14'}`}
            >
                <div className="flex items-center gap-2">
                    {/* Skip Button for TIDB segments */}
                    {currentSegment && (
                        <button
                            onClick={skipSegment}
                            className="flex items-center gap-2 px-4 py-2 bg-[#7DA5FF] text-black rounded-full text-sm font-bold hover:bg-[#5c8fff] transition-all animate-bounce-in shadow-[0_0_20px_rgba(125,165,255,0.4)]"
                        >
                            <Forward className="w-4 h-4" />
                            Skip {currentSegment}
                        </button>
                    )}

                    {/* Next Episode Button */}
                    {showNextEpisode && (
                        <button
                            onClick={() => {
                                if (episodes && mediaInfo?.episode) {
                                    const currentEpisodeIndex = episodes.findIndex(ep => ep.number === mediaInfo.episode);
                                    if (currentEpisodeIndex !== -1 && currentEpisodeIndex < episodes.length - 1) {
                                        setIsNavigatingNext(true);
                                        const nextEpisode = episodes[currentEpisodeIndex + 1];
                                        const baseUrl = mediaInfo.isAnime ? `/anime/watch/${mediaInfo.id}` : `/watch/${mediaInfo.id}`;
                                        const query = mediaInfo.isAnime ? `?ep=${nextEpisode.id}&version=sub` : `?ep=${nextEpisode.id}`;
                                        router.push(`${baseUrl}${query}`);
                                    }
                                }
                            }}
                            disabled={isNavigatingNext}
                            className="flex items-center gap-2 px-4 py-2 bg-[#7DA5FF] text-black rounded-full text-sm font-bold hover:bg-[#5c8fff] transition-all animate-bounce-in shadow-[0_0_20px_rgba(125,165,255,0.4)] disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isNavigatingNext ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <ArrowRight className="w-4 h-4" />
                            )}
                            {isNavigatingNext ? 'Loading...' : 'Next Episode'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
