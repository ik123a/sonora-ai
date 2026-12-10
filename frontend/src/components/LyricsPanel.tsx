import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../stores/usePlayer';
import { useLibrary } from '../stores/useLibrary';
import { engine } from '../audio/engine';
import type { Track } from '../types';
import { activeLineIndex, fetchSyncedLyrics, type LyricLine } from '../services/lyrics';

export function LyricsPanel() {
  const currentTrack = usePlayer((state) => state.currentTrack);
  return <TrackLyrics key={currentTrack?.id ?? 'idle'} track={currentTrack} />;
}

function TrackLyrics({ track }: { track: Track | null }) {
  const embedded = useLibrary((state) => state.tracks.find((item) => item.id === track?.id)?.lyrics);
  const [notice, setNotice] = useState<string | null>(null);
  const [lines, setLines] = useState<LyricLine[] | null>(null);
  const [position, setPosition] = useState(() => engine.position);
  const [loading, setLoading] = useState(false);
  const activeRef = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!lines) return;
    const id = window.setInterval(() => setPosition(engine.position), 250);
    return () => window.clearInterval(id);
  }, [lines]);

  useEffect(() => () => request.current?.abort(), []);

  async function loadKaraoke(): Promise<void> {
    if (!track || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setNotice(null);
    try {
      const synced = await fetchSyncedLyrics(track.artist, track.title, controller.signal);
      if (controller.signal.aborted) return;
      if (synced) { setPosition(engine.position); setLines(synced); }
      else setNotice('No synced lyrics on LRCLIB for this track yet.');
    } catch {
      if (!controller.signal.aborted) setNotice('Lyrics lookup failed. Try again when connected.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const text = track ? embedded || track.lyrics || 'No embedded lyrics. Karaoke view can look up this track on LRCLIB.' : 'No track playing.';
  const active = lines ? activeLineIndex(lines, position) : -1;
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'instant' : 'smooth' });
  }, [active, lines]);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Lyrics</h2>
        {track && !lines && (
          <button className="pill px-3 py-1.5 hover:border-[#ffb800] hover:text-[#ffb800]" disabled={loading} onClick={() => void loadKaraoke()}>
            {loading ? 'Searching…' : 'Karaoke view'}
          </button>
        )}
      </div>
      {lines ? (
        <div className="max-h-80 space-y-1 overflow-auto" aria-label="Synced lyrics">
          {lines.map((l, i) => (
            <div key={i} ref={i === active ? activeRef : undefined}
              className={`rounded px-2 py-1 text-sm transition-colors ${i === active ? 'bg-[#ffb800]/15 font-semibold text-[#ffb800]' : 'text-neutral-400'}`}>
              {l.text}
            </div>
          ))}
        </div>
      ) : (
        <>
          <p className="whitespace-pre-wrap text-sm text-neutral-300">{text}</p>
          {notice && <p className="mt-2 text-sm text-neutral-400" role="status">{notice}</p>}
        </>
      )}
    </div>
  );
}
