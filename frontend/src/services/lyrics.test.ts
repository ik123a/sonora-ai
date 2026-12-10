import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeLineIndex, fetchSyncedLyrics, parseLRC } from '../services/lyrics';

describe('lrc', () => {
  it('parses mm:ss.cc lines in order', () => {
    const lines = parseLRC('[00:12.00]Hello\n[00:10.00]Intro\n[01:02.500]Late');
    expect(lines.map((l) => l.text)).toEqual(['Intro', 'Hello', 'Late']);
    expect(lines[0].time).toBeCloseTo(10);
    expect(lines[2].time).toBeCloseTo(62.5);
  });
  it('finds the active line', () => {
    const lines = parseLRC('[00:10.00]A\n[00:20.00]B');
    expect(activeLineIndex(lines, 5)).toBe(-1);
    expect(activeLineIndex(lines, 15)).toBe(0);
    expect(activeLineIndex(lines, 25)).toBe(1);
  });
});


describe('synced lyric lookup', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('encodes the track name and artist, parses a fixture and passes the abort signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ syncedLyrics: '[00:05.00]Synthetic line' }));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    await expect(fetchSyncedLyrics('Synthetic A & B', 'Title #1', controller.signal)).resolves.toEqual([
      { time: 5, text: 'Synthetic line' },
    ]);
    const [url, options] = fetchMock.mock.calls[0];
    expect(new URL(url).searchParams.get('artist_name')).toBe('Synthetic A & B');
    expect(new URL(url).searchParams.get('track_name')).toBe('Title #1');
    expect(options.signal).toBe(controller.signal);
  });

  it('distinguishes missing lyrics from temporary provider errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchSyncedLyrics('A', 'B')).resolves.toBeNull();
    await expect(fetchSyncedLyrics('A', 'B')).rejects.toThrow('503');
  });
});
