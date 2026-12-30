import Foundation
import Capacitor
import ZIPFoundation

/// AssetPacks (iOS) — same JS name/interface as the Android Play Asset
/// Delivery plugin, so www/index.html needs no platform branch except
/// the audio file extension (.m4a AAC on iOS, .ogg Opus on Android;
/// WKWebView cannot play Ogg Opus).
///
/// Packs: lang_<code>.zip containing audio/<animal>-<story>-<code>.m4a,
/// hosted at TalesAudioPackBaseURL (Info.plist). Downloaded once on
/// first use of a language, unzipped to Application Support, then
/// fully offline. No tracking, no account, no analytics.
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
        FileManager.default.fileExists(
            atPath: packDir(pack).appendingPathComponent("audio").path)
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
              let url = URL(string: base + pack + ".zip") else {
            call.reject("Ljudpaketets adress är inte konfigurerad (TalesAudioPackBaseURL).")
            return
        }
        Task {
            do {
                let (tmp, response) = try await URLSession.shared.download(from: url)
                guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
                    call.reject("Nedladdningen av ljudpaketet misslyckades."); return
                }
                let dest = packDir(pack)
                try FileManager.default.createDirectory(at: dest, withIntermediateDirectories: true)
                try FileManager.default.unzipItem(at: tmp, to: dest)
                guard isInstalled(pack) else {
                    call.reject("Ljudpaketet saknar audio-mapp."); return
                }
                call.resolve()
            } catch {
                call.reject("Ljudpaket: \(error.localizedDescription)")
            }
        }
    }
}
