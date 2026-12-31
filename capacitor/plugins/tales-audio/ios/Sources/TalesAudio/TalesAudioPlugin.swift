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
@objc(TalesAudioPlugin)
public class TalesAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TalesAudioPlugin"
    public let jsName = "AssetPacks"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getPackPath", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fetchPack", returnType: CAPPluginReturnPromise),
    ]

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
        Task {
            do {
                let (mdata, mresp) = try await URLSession.shared.data(from: manifestURL)
                guard let mhttp = mresp as? HTTPURLResponse, mhttp.statusCode == 200,
                      let manifest = try JSONSerialization.jsonObject(with: mdata) as? [String: Any],
                      let parts = manifest["parts"] as? [String], !parts.isEmpty else {
                    call.reject("Kunde inte läsa ljudpaketets innehållslista."); return
                }
                let expected = (manifest["files"] as? NSNumber)?.intValue ?? 0
                let dest = packDir(pack)
                try FileManager.default.createDirectory(at: dest, withIntermediateDirectories: true)
                for part in parts {
                    guard let purl = URL(string: base + part) else {
                        call.reject("Felaktig deladress i ljudpaketet."); return
                    }
                    let (tmp, presp) = try await URLSession.shared.download(from: purl)
                    guard let phttp = presp as? HTTPURLResponse, phttp.statusCode == 200 else {
                        call.reject("Nedladdningen av en del av ljudpaketet misslyckades."); return
                    }
                    try FileManager.default.unzipItem(at: tmp, to: dest)
                }
                let audioDir = dest.appendingPathComponent("audio")
                guard FileManager.default.fileExists(atPath: audioDir.path) else {
                    call.reject("Ljudpaketet saknar audio-mapp."); return
                }
                if expected > 0 {
                    let count = (try? FileManager.default.contentsOfDirectory(
                        atPath: audioDir.path))?.filter { $0.hasSuffix(".m4a") }.count ?? 0
                    guard count == expected else {
                        call.reject("Ljudpaketet blev ofullständigt (\(count)/\(expected) filer)."); return
                    }
                }
                try "ok".write(to: dest.appendingPathComponent(".complete"),
                               atomically: true, encoding: .utf8)
                call.resolve()
            } catch {
                call.reject("Ljudpaket: \(error.localizedDescription)")
            }
        }
    }
}
