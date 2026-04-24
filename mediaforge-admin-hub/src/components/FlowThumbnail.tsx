const VIDEO_EXTS = /\.(mp4|webm|mov|m4v|avi)(\?|$)/i;
const SUPABASE_STORAGE = /\/storage\/v1\/object\/public\//;

/**
 * Optimized flow thumbnail.
 * - Videos (.mp4, .webm): renders <video preload="metadata"> to show first frame without full download
 * - Images on Supabase Storage: rewrites URL to use /render/image/ with resize + quality params
 * - Other images: renders as-is
 */
export default function FlowThumbnail({
  url,
  alt,
  className = "w-10 h-10 rounded-md object-cover border border-border flex-shrink-0",
  width = 200,
  quality = 60,
}: {
  url: string;
  alt: string;
  className?: string;
  width?: number;
  quality?: number;
}) {
  // Video thumbnail — show first frame via <video>
  if (VIDEO_EXTS.test(url)) {
    return (
      <video
        src={`${url}#t=0.1`}
        muted
        preload="metadata"
        playsInline
        className={className}
      />
    );
  }

  // Supabase Storage image — use image transforms for smaller payload
  let optimizedUrl = url;
  if (SUPABASE_STORAGE.test(url)) {
    optimizedUrl = url
      .replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")
      .replace(/\?.*$/, ""); // strip existing query params
    optimizedUrl += `?width=${width}&resize=contain&quality=${quality}`;
  }

  return (
    <img
      src={optimizedUrl}
      alt={alt}
      className={className}
      loading="lazy"
    />
  );
}
