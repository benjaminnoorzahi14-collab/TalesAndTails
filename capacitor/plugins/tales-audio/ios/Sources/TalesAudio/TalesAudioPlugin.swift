import Foundation
import Capacitor
import ZIPFoundation

/// AssetPacks (iOS) — same JS name/interface as the Android Play Asset
/// Delivery plugin, so www/index.html needs no platform branch except
/// the audio file extension (.m4a AAC on iOS, .ogg Opus on Android;
/// WKWebView cannot play Ogg Opus).
///
/// Packs: a manifest lang_<code>.json at TalesAudioPackBaseURL
/// (Info.plist) lists part zips (lang_<code>_1.zip, _2.zip, ...), each
/// containing audio/<animal>-<story>-<code>.m4a files. All parts are
/// downloaded once on first use of a language and unzipped into the
/// same folder in Application Support, then fully offline. A
/// ".complete" marker is written only after every part arrived and
/// the file count matches the manifest. No tracking, no account,
/// no analytics.
///
/// Re-downloads always start from an empty pack folder: a failed or
/// interrupted attempt can leave half-extracted files behind, and
/// ZIPFoundation's unzipItem refuses to overwrite existing files
/// ("... kunde inte sparas ... det redan finns en fil med det
/// namnet"), so without the cleanup every retry would fail on the
/// leftovers of the previous one. Downloads are also single-flight
/// per pack: a second fetchPack for a pack already downloading
/// queues up and is settled with the same result instead of starting
/// a parallel extraction into the same folder.
@objc(TalesAudioPlugin)
public class TalesAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TalesAudioPlugin"
    public let jsName = "AssetPacks"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getPackPath", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fetchPack", returnType: CAPPluginReturnPromise),
    ]

    /// Errors whose text is shown to the user exactly as written.
    /// Any other error thrown while fetching is reported as
    /// "Ljudpaket: <localizedDescription>", same as before.
    private enum FetchFailure: Error {
        case message(String)
    }

    /// Single-flight guard: pack name -> calls waiting for the
    /// download already in progress for that pack.
    private let flightLock = NSLock()
    private var waitingCalls: [String: [CAPPluginCall]] = [:]

    private func packDir(_ pack: String) -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory,
                                            in: .userDomainMask).first!
        return base.appendingPathComponent("audio-packs/\(pack)", isDirectory: true)
    }
    private func isInstalled(_ pack: String) -> Bool {
        let dir = packDir(pack)
        return FileManager.default.fileExists(
            atPath: dir.appendingPathComponent("audio").path)
            && FileManager.default.fileExists(
                atPath: dir.appendingPathComponent(".complete").path)
    }

    @objc func getPackPath(_ call: CAPPluginCall) {
        guard let pack = call.getString("pack") else { call.reject("pack saknas"); return }
        call.resolve(["path": isInstalled(pack) ? packDir(pack).path : NSNull()])
    }

    @objc func fetchPack(_ call: CAPPluginCall) {
        guard let pack = call.getString("pack") else { call.reject("pack saknas"); return }
        if isInstalled(pack) { call.resolve(); return }
        guard let base = Bundle.main.object(forInfoDictionaryKey: "TalesAudioPackBaseURL") as? String,
              !base.contains("REPLACE-WITH"),
              let manifestURL = URL(string: base + pack + ".json") else {
            call.reject("Ljudpaketets adress är inte konfigurerad (TalesAudioPackBaseURL).")
            return
        }
        // Single-flight: if this pack is already downloading, queue
        // the call and let the running download settle it.
        flightLock.lock()
        if waitingCalls[pack] != nil {
            waitingCalls[pack]?.append(call)
            flightLock.unlock()
            return
        }
        waitingCalls[pack] = [call]
        flightLock.unlock()
        Task {
            var rejection: String? = nil
            do {
                try await self.performFetch(pack: pack, base: base, manifestURL: manifestURL)
            } catch FetchFailure.message(let text) {
                rejection = text
            } catch {
                rejection = "Ljudpaket: \(error.localizedDescription)"
            }
            self.settleFetch(pack: pack, rejection: rejection)
        }
    }

    /// Settles every call waiting on this pack's download (the one
    /// that started it plus any that queued up behind it).
    private func settleFetch(pack: String, rejection: String?) {
        flightLock.lock()
        let calls = waitingCalls.removeValue(forKey: pack) ?? []
        flightLock.unlock()
        for call in calls {
            if let rejection {
                call.reject(rejection)
            } else {
                call.resolve()
            }
        }
    }

    private func performFetch(pack: String, base: String, manifestURL: URL) async throws {
        let (mdata, mresp) = try await URLSession.shared.data(from: manifestURL)
        guard let mhttp = mresp as? HTTPURLResponse, mhttp.statusCode == 200,
              let manifest = try JSONSerialization.jsonObject(with: mdata) as? [String: Any],
              let parts = manifest["parts"] as? [String], !parts.isEmpty else {
            throw FetchFailure.message("Kunde inte läsa ljudpaketets innehållslista.")
        }
        let expected = (manifest["files"] as? NSNumber)?.intValue ?? 0
        let dest = packDir(pack)
        // Start clean: wipe any half-extracted leftovers from an
        // earlier attempt (only this pack's folder — other languages
        // are untouched), so extraction can never collide with an
        // existing file of the same name.
        if FileManager.default.fileExists(atPath: dest.path) {
            try FileManager.default.removeItem(at: dest)
        }
        try FileManager.default.createDirectory(at: dest, withIntermediateDirectories: true)
        for part in parts {
            guard let purl = URL(string: base + part) else {
                throw FetchFailure.message("Felaktig deladress i ljudpaketet.")
            }
            let (tmp, presp) = try await URLSession.shared.download(from: purl)
            guard let phttp = presp as? HTTPURLResponse, phttp.statusCode == 200 else {
                throw FetchFailure.message("Nedladdningen av en del av ljudpaketet misslyckades.")
            }
            try FileManager.default.unzipItem(at: tmp, to: dest)
        }
        let audioDir = dest.appendingPathComponent("audio")
        guard FileManager.default.fileExists(atPath: audioDir.path) else {
            throw FetchFailure.message("Ljudpaketet saknar audio-mapp.")
        }
        if expected > 0 {
            let count = (try? FileManager.default.contentsOfDirectory(
                atPath: audioDir.path))?.filter { $0.hasSuffix(".m4a") }.count ?? 0
            guard count == expected else {
                throw FetchFailure.message("Ljudpaketet blev ofullständigt (\(count)/\(expected) filer).")
            }
        }
        try "ok".write(to: dest.appendingPathComponent(".complete"),
                       atomically: true, encoding: .utf8)
    }
}
