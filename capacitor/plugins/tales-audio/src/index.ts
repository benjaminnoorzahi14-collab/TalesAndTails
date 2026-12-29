// JS interface mirrors Android AssetPacks: getPackPath({pack}) -> {path|null},
// fetchPack({pack}) downloads+unzips the AAC language pack on iOS.
export interface AssetPacksPlugin {
  getPackPath(opts: { pack: string }): Promise<{ path: string | null }>;
  fetchPack(opts: { pack: string }): Promise<void>;
}
