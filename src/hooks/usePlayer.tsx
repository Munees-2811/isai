import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Constants from 'expo-constants';
import { setAudioModeAsync, useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import { listMyFavouriteSongIds, recordMyListening, setMyFavourite } from '@/services/supabase';
import { RepeatMode, Track } from '@/types';

const RESUME_KEY = 'isai.player.resume.v2';
const QUEUE_KEY = 'isai.player.queue.v2';
const LEGACY_PLAYER_KEYS = ['isai.player.resume.v1', 'isai.player.queue.v1'] as const;
const HISTORY_INTERVAL_SEC = 30;
// Expo Go does not include app-specific native config plugin changes, including
// Android's AudioControlsService. `expoVersion` is present only in Expo Go.
const supportsConfiguredBackgroundAudio = Constants.expoVersion === null;

interface PlayerContextValue {
  queue: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  durationSec: number;
  progressSec: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  likedTrackIds: string[];
  playTrack: (track: Track, newQueue?: Track[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (trackId: string) => void;
  toggleLike: (trackId: string, track?: Track) => void;
  isLiked: (trackId: string) => boolean;
  retryPlayback: () => void;
  dismissPlayer: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function validStreamUrl(value?: string) {
  if (!value) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function messageForAudioError(error: string) {
  const normalized = error.toLowerCase();
  if (normalized.includes('network') || normalized.includes('connection') || normalized.includes('timeout')) {
    return 'Connection interrupted. Check your internet and try again.';
  }
  return 'This audio source is unavailable. Try another track or retry.';
}

function loopForMode(mode: RepeatMode): 'none' | 'all' | 'single' {
  if (mode === 'all') return 'all';
  if (mode === 'one') return 'single';
  return 'none';
}

function lockMetadata(track: Track) {
  return {
    title: track.title,
    artist: track.artist,
    albumTitle: track.album,
    artworkUrl: typeof track.artwork === 'object' && 'uri' in track.artwork ? track.artwork.uri : undefined,
  };
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>([]);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const audioPlaylist = useAudioPlaylist({ sources: [], updateInterval: 500, loop: 'none' });
  // expo-audio exposes imperative playback commands on the hook result. Keep that
  // controller behind a ref so React's immutable render-value lint rule does not
  // mistake those documented commands for render-state mutations.
  const playlistRef = useRef(audioPlaylist);
  const audioStatus = useAudioPlaylistStatus(audioPlaylist);
  const nativeTracks = useRef<Track[]>([]);
  const nativeQueueInitialized = useRef(false);
  const pendingResumeSeek = useRef<number | null>(null);
  const userInteracted = useRef(false);
  const lastHistoryPosition = useRef(-1);
  const originalQueue = useRef<Track[] | null>(null);

  const syncNativeQueue = useCallback((items: Track[], selected: Track | null, shouldPlay: boolean) => {
    nativeQueueInitialized.current = true;
    const sourceTracks = items.filter((track) => validStreamUrl(track.audioUrl));
    if (selected?.audioUrl && validStreamUrl(selected.audioUrl) && !sourceTracks.some((track) => track.id === selected.id)) {
      sourceTracks.unshift(selected);
    }
    playlistRef.current.pause();
    playlistRef.current.clear();
    playlistRef.current.loop = loopForMode(repeatMode);
    for (const track of sourceTracks) playlistRef.current.add({ uri: track.audioUrl! });
    nativeTracks.current = sourceTracks;

    const selectedIndex = selected ? sourceTracks.findIndex((track) => track.id === selected.id) : -1;
    if (selectedIndex < 0 || !selected) {
      if (supportsConfiguredBackgroundAudio) playlistRef.current.clearLockScreenControls();
      return;
    }

    playlistRef.current.skipTo(selectedIndex);
    if (supportsConfiguredBackgroundAudio) {
      playlistRef.current.setActiveForLockScreen(true, lockMetadata(selected), {
        showNextTrack: sourceTracks.length > 1,
        showPreviousTrack: sourceTracks.length > 1,
      });
    }
    if (shouldPlay) playlistRef.current.play();
    else playlistRef.current.pause();
  }, [playlistRef, repeatMode]);

  useEffect(() => {
    let active = true;
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'doNotMix',
      shouldPlayInBackground: supportsConfiguredBackgroundAudio,
    }).catch((error: unknown) => {
      if (__DEV__) console.warn('Could not configure background audio.', error);
    });

    void Promise.all([
      AsyncStorage.getItem(RESUME_KEY),
      AsyncStorage.getItem(QUEUE_KEY),
      listMyFavouriteSongIds().catch(() => [] as string[]),
    ]).then(([savedResume, savedQueue, savedFavourites]) => {
      if (!active || userInteracted.current) return;
      void AsyncStorage.multiRemove([...LEGACY_PLAYER_KEYS]);
      setLikedTrackIds(savedFavourites);
      if (savedQueue) {
        try {
          const parsed: unknown = JSON.parse(savedQueue);
          if (Array.isArray(parsed)) setQueue(parsed.filter((track): track is Track =>
            Boolean(track && typeof track === 'object' && validStreamUrl((track as Track).audioUrl)),
          ));
        } catch {
          void AsyncStorage.removeItem(QUEUE_KEY);
        }
      }
      if (savedResume) {
        try {
          const resume = JSON.parse(savedResume) as { track?: Track; position?: number };
          if (resume.track?.id && validStreamUrl(resume.track.audioUrl)) {
            setCurrentTrack(resume.track);
            const position = Math.max(0, Number(resume.position) || 0);
            pendingResumeSeek.current = position;
            setProgressSec(position);
          }
        } catch {
          void AsyncStorage.removeItem(RESUME_KEY);
        }
      }
    }).catch(() => {}).finally(() => {
      if (active) setHydrated(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hydrated || !currentTrack || nativeQueueInitialized.current) return;
    syncNativeQueue(queue, currentTrack, isPlaying);
  }, [currentTrack, hydrated, isPlaying, queue, syncNativeQueue]);

  useEffect(() => {
    playlistRef.current.loop = loopForMode(repeatMode);
  }, [playlistRef, repeatMode]);

  useEffect(() => {
    const subscription = playlistRef.current.addListener('trackChanged', ({ currentIndex }) => {
      const next = nativeTracks.current[currentIndex];
      if (!next) return;
      setCurrentTrack((previous) => previous?.id === next.id ? previous : next);
      setProgressSec(0);
      setPlaybackError(null);
      setIsPlaying(true);
      lastHistoryPosition.current = -1;
      void recordMyListening(next.id, 0, false, next).catch((error: unknown) => {
        if (__DEV__) console.warn('Could not save listening history.', error);
      });
      if (supportsConfiguredBackgroundAudio) playlistRef.current.updateLockScreenMetadata(lockMetadata(next));
    });
    return () => subscription.remove();
  }, [playlistRef]);

  useEffect(() => {
    const subscription = playlistRef.current.addListener('playlistStatusUpdate', (status) => {
      const rawError = (status as unknown as { error?: unknown }).error;
      const message = typeof rawError === 'string'
        ? rawError
        : rawError && typeof rawError === 'object' && 'message' in rawError && typeof rawError.message === 'string'
          ? rawError.message
          : null;
      if (message) {
        setPlaybackError(messageForAudioError(message));
        setIsPlaying(false);
      }
    });
    return () => subscription.remove();
  }, [playlistRef]);

  useEffect(() => {
    if (!hydrated) return;
    const timeout = setTimeout(() => {
      const position = currentTrack?.audioUrl ? audioStatus.currentTime : progressSec;
      void AsyncStorage.setItem(RESUME_KEY, JSON.stringify({ track: currentTrack, position })).catch(() => {});
      void AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue)).catch(() => {});
    }, 2_000);
    return () => clearTimeout(timeout);
  }, [audioStatus.currentTime, currentTrack, hydrated, progressSec, queue]);

  useEffect(() => {
    if (!currentTrack?.audioUrl || !audioStatus.isLoaded || pendingResumeSeek.current === null) return;
    const position = pendingResumeSeek.current;
    pendingResumeSeek.current = null;
    void playlistRef.current.seekTo(position).catch(() => {});
  }, [playlistRef, audioStatus.isLoaded, currentTrack?.audioUrl]);

  useEffect(() => {
    if (!currentTrack || !hydrated) return;
    const position = Math.floor(currentTrack.audioUrl ? audioStatus.currentTime : progressSec);
    if (position < 1 || position - lastHistoryPosition.current < HISTORY_INTERVAL_SEC) return;
    lastHistoryPosition.current = position;
    void recordMyListening(currentTrack.id, position, position >= currentTrack.durationSec - 5, currentTrack).catch((error: unknown) => {
      if (__DEV__) console.warn('Could not save listening history.', error);
    });
  }, [audioStatus.currentTime, currentTrack, hydrated, progressSec]);

  const playTrack = useCallback((track: Track, newQueue?: Track[]) => {
    userInteracted.current = true;
    const nextQueue = newQueue?.length
      ? (newQueue.some((item) => item.id === track.id) ? newQueue : [track, ...newQueue])
      : queue.some((item) => item.id === track.id) ? queue : [...queue, track];
    setQueue(nextQueue);
    setCurrentTrack(track);
    setProgressSec(0);
    setPlaybackError(track.audioUrl && validStreamUrl(track.audioUrl) ? null : 'Audio is unavailable for this track.');
    setIsPlaying(Boolean(track.audioUrl && validStreamUrl(track.audioUrl)));
    lastHistoryPosition.current = -1;
    syncNativeQueue(nextQueue, track, Boolean(track.audioUrl && validStreamUrl(track.audioUrl)));
    void recordMyListening(track.id, 0, false, track).catch((error: unknown) => {
      if (__DEV__) console.warn('Could not save listening history.', error);
    });
  }, [queue, syncNativeQueue]);

  const playNext = useCallback(() => {
    if (!queue.length) return;
    const available = queue.filter((track) => validStreamUrl(track.audioUrl));
    const currentIndex = queue.findIndex((track) => track.id === currentTrack?.id);
    let next: Track | undefined;
    if (isShuffle && available.length > 1) {
      const choices = available.filter((track) => track.id !== currentTrack?.id);
      next = choices[Math.floor(Math.random() * choices.length)];
    } else {
      for (let step = 1; step <= queue.length; step += 1) {
        const targetIndex = currentIndex + step;
        if (targetIndex < queue.length) {
          if (validStreamUrl(queue[targetIndex].audioUrl)) {
            next = queue[targetIndex];
            break;
          }
        } else if (repeatMode === 'all') {
          const wrapped = queue[(targetIndex) % queue.length];
          if (validStreamUrl(wrapped.audioUrl)) {
            next = wrapped;
            break;
          }
        } else break;
      }
    }
    if (!next) {
      playlistRef.current.pause();
      setIsPlaying(false);
      if (!available.length) setPlaybackError('No playable audio source is available in this queue.');
      return;
    }
    setCurrentTrack(next);
    setProgressSec(0);
    setPlaybackError(null);
    setIsPlaying(true);
    lastHistoryPosition.current = -1;
    syncNativeQueue(queue, next, true);
  }, [playlistRef, currentTrack?.id, isShuffle, queue, repeatMode, syncNativeQueue]);

  const playPrevious = useCallback(() => {
    if (!currentTrack || !queue.length) return;
    if (audioStatus.currentTime > 5) {
      setProgressSec(0);
      void playlistRef.current.seekTo(0).catch(() => {});
      return;
    }
    const nativeIndex = nativeTracks.current.findIndex((track) => track.id === currentTrack.id);
    if (nativeIndex > 0) {
      playlistRef.current.previous();
      return;
    }
    if (repeatMode === 'all' && nativeTracks.current.length > 1) {
      playlistRef.current.previous();
      return;
    }
    if (currentTrack.audioUrl) void playlistRef.current.seekTo(0).catch(() => {});
    setProgressSec(0);
  }, [playlistRef, audioStatus.currentTime, currentTrack, queue.length, repeatMode]);

  const togglePlayPause = useCallback(() => {
    userInteracted.current = true;
    if (!currentTrack) return;
    if (!validStreamUrl(currentTrack.audioUrl)) {
      setPlaybackError('Audio is unavailable for this track.');
      setIsPlaying(false);
      return;
    }
    setPlaybackError(null);
    if (audioStatus.playing) {
      playlistRef.current.pause();
      setIsPlaying(false);
    } else {
      playlistRef.current.play();
      setIsPlaying(true);
    }
  }, [playlistRef, audioStatus.playing, currentTrack]);

  const seekTo = useCallback((seconds: number) => {
    if (!currentTrack) return;
    const duration = audioStatus.duration > 0 ? audioStatus.duration : currentTrack.durationSec;
    const clamped = Math.max(0, Math.min(seconds, duration));
    setProgressSec(clamped);
    if (validStreamUrl(currentTrack.audioUrl)) void playlistRef.current.seekTo(clamped).catch(() => {});
  }, [playlistRef, audioStatus.duration, currentTrack]);

  const toggleShuffle = useCallback(() => {
    if (!isShuffle) {
      originalQueue.current = queue;
      const rest = queue.filter((track) => track.id !== currentTrack?.id);
      for (let index = rest.length - 1; index > 0; index -= 1) {
        const target = Math.floor(Math.random() * (index + 1));
        [rest[index], rest[target]] = [rest[target], rest[index]];
      }
      const shuffled = currentTrack ? [currentTrack, ...rest] : rest;
      setQueue(shuffled);
      if (currentTrack) syncNativeQueue(shuffled, currentTrack, audioStatus.playing);
      setIsShuffle(true);
    } else {
      const restored = originalQueue.current ?? queue;
      originalQueue.current = null;
      setQueue(restored);
      if (currentTrack) syncNativeQueue(restored, currentTrack, audioStatus.playing);
      setIsShuffle(false);
    }
  }, [audioStatus.playing, currentTrack, isShuffle, queue, syncNativeQueue]);

  const cycleRepeatMode = useCallback(() => {
    const next: RepeatMode = repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
    setRepeatMode(next);
    playlistRef.current.loop = loopForMode(next);
  }, [playlistRef, repeatMode]);

  const addToQueue = useCallback((track: Track) => {
    if (queue.some((item) => item.id === track.id)) return;
    const nextQueue = [...queue, track];
    setQueue(nextQueue);
    if (validStreamUrl(track.audioUrl)) {
      playlistRef.current.add({ uri: track.audioUrl! });
      nativeTracks.current = [...nativeTracks.current, track];
      const selected = currentTrack ?? track;
      if (supportsConfiguredBackgroundAudio) {
        playlistRef.current.setActiveForLockScreen(true, lockMetadata(selected), {
          showNextTrack: nativeTracks.current.length > 1,
          showPreviousTrack: nativeTracks.current.length > 1,
        });
      }
    }
  }, [playlistRef, currentTrack, queue]);

  const removeFromQueue = useCallback((trackId: string) => {
    const nextQueue = queue.filter((item) => item.id !== trackId);
    setQueue(nextQueue);
    if (!currentTrack) return;
    // Keep the active item loaded so removing it from the upcoming queue never interrupts playback.
    syncNativeQueue(nextQueue, currentTrack, audioStatus.playing);
  }, [audioStatus.playing, currentTrack, queue, syncNativeQueue]);

  const toggleLike = useCallback((trackId: string, track?: Track) => {
    setLikedTrackIds((previous) => {
      const favourite = !previous.includes(trackId);
      void setMyFavourite(trackId, favourite, track ?? (currentTrack?.id === trackId ? currentTrack : undefined)).catch((error: unknown) => {
        if (__DEV__) console.warn('Could not sync favourite.', error);
      });
      return favourite ? [...previous, trackId] : previous.filter((id) => id !== trackId);
    });
  }, [currentTrack]);

  const isLiked = useCallback((trackId: string) => likedTrackIds.includes(trackId), [likedTrackIds]);
  const retryPlayback = useCallback(() => {
    if (!currentTrack || !validStreamUrl(currentTrack.audioUrl)) return;
    setPlaybackError(null);
    setIsPlaying(true);
    syncNativeQueue(queue, currentTrack, true);
  }, [currentTrack, queue, syncNativeQueue]);

  const dismissPlayer = useCallback(() => {
    playlistRef.current.pause();
    setIsPlaying(false);
    setCurrentTrack(null);
    setProgressSec(0);
    setPlaybackError(null);
    void AsyncStorage.removeItem(RESUME_KEY).catch(() => {});
  }, [playlistRef]);

  const value = useMemo<PlayerContextValue>(() => ({
    queue,
    currentTrack,
    isPlaying: currentTrack?.audioUrl ? audioStatus.playing : isPlaying,
    isBuffering: Boolean(currentTrack?.audioUrl && audioStatus.isBuffering),
    playbackError: playbackError ?? (currentTrack && !currentTrack.audioUrl ? 'Audio is unavailable for this track.' : null),
    durationSec: currentTrack?.audioUrl && audioStatus.duration > 0 ? audioStatus.duration : currentTrack?.durationSec ?? 0,
    progressSec: currentTrack?.audioUrl ? audioStatus.currentTime : progressSec,
    isShuffle,
    repeatMode,
    likedTrackIds,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    addToQueue,
    removeFromQueue,
    toggleLike,
    isLiked,
    retryPlayback,
    dismissPlayer,
  }), [queue, currentTrack, audioStatus.playing, audioStatus.isBuffering, audioStatus.duration, audioStatus.currentTime,
    isPlaying, playbackError, progressSec, isShuffle, repeatMode, likedTrackIds, playTrack, togglePlayPause,
    playNext, playPrevious, seekTo, toggleShuffle, cycleRepeatMode, addToQueue, removeFromQueue, toggleLike,
    isLiked, retryPlayback, dismissPlayer]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used inside a PlayerProvider');
  return context;
}
