export function assetUrl(path) {
  return globalThis.atlasEmbeddedAssets?.[path] ?? import.meta.env.BASE_URL + path;
}
