"use client";

import type { CSSProperties } from "react";
import type { MediaAssetMetadataMap } from "../lib/media";

type Props = {
  src?: string | null;
  media?: MediaAssetMetadataMap;
  alt?: string | null;
  fallbackAlt?: string | null;
  width?: number;
  height?: number;
  sizes?: string;
  className?: string;
  fit?: "cover" | "contain";
  isDecorative?: boolean;
  priority?: boolean;
  loading?: "eager" | "lazy";
  fallbackSrc?: string;
  aspectRatio?: string;
  caption?: string | null;
};

export function ResponsiveMediaImage({
  src,
  media,
  alt,
  fallbackAlt,
  width,
  height,
  sizes = "100vw",
  className,
  fit = "cover",
  isDecorative,
  priority = false,
  loading,
  fallbackSrc = "/chekad-logo.svg",
  aspectRatio,
  caption,
}: Props) {
  if (!src) return null;
  const metadata = media?.[src];
  const variants = (metadata?.variants || [])
    .filter((variant) => variant.mime_type === "image/webp" && variant.width > 0 && variant.url)
    .sort((a, b) => a.width - b.width);
  const srcSet = variants.map((variant) => `${variant.url} ${variant.width}w`).join(", ");
  const imageWidth = metadata?.width ?? width;
  const imageHeight = metadata?.height ?? height;
  const decorative = isDecorative ?? metadata?.is_decorative === true;
  const resolvedAlt = decorative ? "" : (alt?.trim() || metadata?.alt_text?.trim() || fallbackAlt?.trim() || "");
  const resolvedCaption = caption?.trim() || metadata?.caption?.trim() || "";
  const style: CSSProperties = {
    ...(aspectRatio ? { aspectRatio } : {}),
    ...(metadata && Number.isFinite(metadata.focal_x) && Number.isFinite(metadata.focal_y)
      ? { objectPosition: `${Math.round((metadata.focal_x ?? 0.5) * 100)}% ${Math.round((metadata.focal_y ?? 0.5) * 100)}%` }
      : {}),
    objectFit: fit,
  };

  const picture = (
    <picture className="block min-w-0 max-w-full">
      {srcSet ? <source type="image/webp" srcSet={srcSet} sizes={sizes} /> : null}
      <img
        src={src}
        alt={resolvedAlt}
        {...(imageWidth ? { width: imageWidth } : {})}
        {...(imageHeight ? { height: imageHeight } : {})}
        sizes={sizes}
        loading={priority ? "eager" : loading || "lazy"}
        decoding="async"
        {...(priority ? { fetchPriority: "high" as const } : {})}
        className={className}
        style={style}
        onError={(event) => {
          const image = event.currentTarget;
          if (image.dataset.fallbackApplied === "true") return;
          image.dataset.fallbackApplied = "true";
          image.closest("picture")?.querySelectorAll("source").forEach((source) => source.removeAttribute("srcset"));
          image.src = fallbackSrc;
          image.alt = "";
          image.setAttribute("aria-hidden", "true");
          image.classList.add("media-image-fallback");
        }}
      />
    </picture>
  );

  return resolvedCaption ? (
    <figure className="block min-w-0 max-w-full">
      {picture}
      <figcaption className="mt-2 text-center text-xs leading-6 text-slate-500">{resolvedCaption}</figcaption>
    </figure>
  ) : picture;
}
