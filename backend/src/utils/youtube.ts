/**
 * YouTube URL Parser and Validator (FR-13, FR-14)
 * Supports standard watch URLs, short URLs (youtu.be), YouTube Shorts, and embed URLs.
 */

const YOUTUBE_REGEX =
  /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[^\s&]*)?/;

export interface ParsedVideoInfo {
  isValid: boolean;
  videoId: string | null;
  platform: 'YOUTUBE' | 'UNKNOWN';
  normalizedUrl: string | null;
  embedUrl: string | null;
}

export function parseAndValidateVideoUrl(rawUrl: string): ParsedVideoInfo {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return {
      isValid: false,
      videoId: null,
      platform: 'UNKNOWN',
      normalizedUrl: null,
      embedUrl: null,
    };
  }

  const trimmed = rawUrl.trim();
  const match = trimmed.match(YOUTUBE_REGEX);

  if (!match || !match[1]) {
    return {
      isValid: false,
      videoId: null,
      platform: 'UNKNOWN',
      normalizedUrl: null,
      embedUrl: null,
    };
  }

  const videoId = match[1];

  return {
    isValid: true,
    videoId,
    platform: 'YOUTUBE',
    normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
  };
}
