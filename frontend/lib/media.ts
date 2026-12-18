export type MediaAssetVariant = {
  url: string;
  mime_type: "image/webp" | string;
  width: number;
  height: number;
  size_bytes: number;
};

export type MediaAssetMetadata = {
  asset_id?: number;
  display_name?: string;
  mime_type?: string;
  size_bytes?: number;
  width: number;
  height: number;
  alt_text?: string | null;
  caption?: string | null;
  is_decorative?: boolean;
  focal_x?: number;
  focal_y?: number;
  variants: MediaAssetVariant[];
};

export type MediaAssetMetadataMap = Record<string, MediaAssetMetadata>;

export function mediaMetadataFor(
  map: MediaAssetMetadataMap | undefined,
  url: string | null | undefined,
): MediaAssetMetadata | undefined {
  return url && map ? map[url] : undefined;
}
