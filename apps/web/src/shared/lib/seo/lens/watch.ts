import { seoHeadline } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { resolveVideo } from '@/shared/lib/media/videoEmbed';

export function watchMedia(url?: string | null, thumbnail?: string | null) {
  if (!url || !/^https:\/\//i.test(url)) return null;
  const embedded = resolveVideo(url);
  const poster = thumbnail || embedded?.autoThumbnailUrl;
  if (!poster || !/^https:\/\//i.test(poster)) return null;
  if (embedded) return { poster, embedUrl: embedded.embedUrl.replace(/\?autoplay=1$/, '') };
  if (/\.(mp4|webm|m4v)(\?|$)/i.test(url)) return { poster, contentUrl: url };
  return null;
}

export function watchInfo(lens: CmsLens) {
  const item = lens.lenses.find(l => l.label === '영상' && l.video_url);
  const media = watchMedia(item?.video_url, item?.thumbnail_url);
  if (!media) return null;
  const name = seoHeadline(lens.headline);
  return {
    ...media, name, path: watchPath(lens.id), description: lens.context || name,
    transcript: item?.transcript?.trim(), date: lens.published_at || lens.date,
  };
}

export function watchPath(id: string) {
  return '/watch/' + encodeURIComponent(id);
}
