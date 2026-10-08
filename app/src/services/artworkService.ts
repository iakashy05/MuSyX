import { NativeModules, Platform } from 'react-native';

const { MuSyXArtwork } = NativeModules;

export interface ScanValidationResult {
  validUris: string[];
  artworks: Record<string, string>;
}

export const artworkService = {
  /**
   * Checks whether the native MuSyXArtwork module is registered in the Android runtime.
   */
  isAvailable(): boolean {
    return Platform.OS === 'android' && !!MuSyXArtwork;
  },

  /**
   * Retrieves embedded album cover art for a single audio file URI.
   * Returns a local cached file:// URI or null if no embedded picture exists.
   */
  async getArtwork(uri: string): Promise<string | null> {
    if (!this.isAvailable() || !uri) return null;
    try {
      const artUri = await MuSyXArtwork.getArtwork(uri);
      return artUri || null;
    } catch {
      return null;
    }
  },

  /**
   * Batch extracts embedded artwork for a collection of track URIs.
   * Returns a map of { [trackUri]: artworkFileUri }.
   */
  async getBatchArtwork(uris: string[]): Promise<Record<string, string>> {
    if (!this.isAvailable() || uris.length === 0) return {};
    try {
      const map: Record<string, string> = await MuSyXArtwork.getBatchArtwork(uris);
      return map || {};
    } catch (e) {
      console.warn('[MuSyX Artwork] Batch artwork extraction failed:', e);
      return {};
    }
  },

  /**
   * Validates physical file existence on disk, automatically pruning deleted files
   * from Android's MediaStore database, and returns only existing URIs with their artwork.
   */
  async scanAndValidateTracks(uris: string[]): Promise<ScanValidationResult> {
    if (!this.isAvailable() || uris.length === 0) {
      return { validUris: uris, artworks: {} };
    }
    try {
      const result: ScanValidationResult = await MuSyXArtwork.scanAndValidateTracks(uris);
      return {
        validUris: result?.validUris || uris,
        artworks: result?.artworks || {},
      };
    } catch (e) {
      console.warn('[MuSyX Artwork] scanAndValidateTracks failed, falling back:', e);
      return { validUris: uris, artworks: {} };
    }
  },
};
