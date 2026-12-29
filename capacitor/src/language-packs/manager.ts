import { Directory, Filesystem } from '@capacitor/filesystem';

/**
 * Språkpaket-hanterare (se ../../docs/sprakpaket.md).
 *
 * Gemensamt gränssnitt oavsett leveransväg:
 *  - Android: Play Asset Delivery (native-lager, TODO vid bygge)
 *  - iOS: On Demand Resources (native-lager, TODO vid bygge)
 *  - Fallback/enda väg: nedladdning fil för fil från CDN enligt
 *    manifestet — det är den vägen som är implementerad här.
 *
 * Ett språk = free-paket (45 sagor, ~13 MB) + full-paket (405 sagor,
 * ~117 MB). Nedladdning kräver aldrig köp; entitlement styr uppspelning.
 */

export type LanguageCode =
  | 'sv' | 'en' | 'fa' | 'ar' | 'es' | 'de' | 'ru' | 'hi' | 'zh';

export interface PackFile {
  path: string;
  bytes: number;
  sha256: string;
}

export interface LanguagePack {
  id: string; // t.ex. "lang_sv_full"
  language: LanguageCode;
  kind: 'free' | 'full';
  storyCount: number;
  files: PackFile[];
}

export interface PackManifest {
  version: number;
  packs: LanguagePack[];
}

export interface DownloadProgress {
  packId: string;
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  bytesTotal: number;
}

// TODO(Benjamin/drift): sätt till CDN-/filserverbasen om CDN-vägen
// väljs, annars används native-paketen och den här lämnas oanvänd.
const CDN_BASE_URL = 'https://TODO-cdn.talesandtails.example/';

const packDir = (packId: string) => `language-packs/${packId}`;

async function fileExists(path: string): Promise<boolean> {
  try {
    await Filesystem.stat({ path, directory: Directory.Data });
    return true;
  } catch {
    return false;
  }
}

/** Är paketet helt nedladdat (alla filer på plats)? */
export async function isPackDownloaded(pack: LanguagePack): Promise<boolean> {
  for (const file of pack.files) {
    if (!(await fileExists(`${packDir(pack.id)}/${file.path}`))) {
      return false;
    }
  }
  return true;
}

/**
 * Hämta ett paket fil för fil (återupptagbart: befintliga filer hoppas
 * över). TODO: verifiera sha256 per fil efter nedladdning när en
 * hash-funktion kopplas in; manifestet bär redan checksumman.
 */
export async function downloadPack(
  pack: LanguagePack,
  onProgress?: (progress: DownloadProgress) => void,
  concurrency = 4,
): Promise<void> {
  const bytesTotal = pack.files.reduce((sum, f) => sum + f.bytes, 0);
  let filesDone = 0;
  let bytesDone = 0;
  const queue = [...pack.files];

  async function worker(): Promise<void> {
    for (;;) {
      const file = queue.shift();
      if (!file) return;
      const target = `${packDir(pack.id)}/${file.path}`;
      if (!(await fileExists(target))) {
        const response = await fetch(`${CDN_BASE_URL}packs/${pack.id}/${file.path}`);
        if (!response.ok) {
          throw new Error(`Nedladdning misslyckades: ${file.path} (${response.status})`);
        }
        const buffer = await response.arrayBuffer();
        await Filesystem.writeFile({
          path: target,
          directory: Directory.Data,
          data: arrayBufferToBase64(buffer),
          recursive: true,
        });
      }
      filesDone += 1;
      bytesDone += file.bytes;
      onProgress?.({
        packId: pack.id,
        filesDone,
        filesTotal: pack.files.length,
        bytesDone,
        bytesTotal,
      });
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, pack.files.length) }, worker),
  );
}

/** Lokal sökväg att spela upp ifrån (offline-cache). */
export async function localAudioUri(
  pack: LanguagePack,
  filePath: string,
): Promise<string> {
  const { uri } = await Filesystem.getUri({
    path: `${packDir(pack.id)}/${filePath}`,
    directory: Directory.Data,
  });
  return uri;
}

/** Ta bort ett nedladdat språk (föräldrainställning: frigör utrymme). */
export async function deletePack(pack: LanguagePack): Promise<void> {
  await Filesystem.rmdir({
    path: packDir(pack.id),
    directory: Directory.Data,
    recursive: true,
  }).catch(() => undefined);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
