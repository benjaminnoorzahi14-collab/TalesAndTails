// swift-tools-version: 5.9
// SPM layout: Swift sources live in ios/Sources/<Target> (same layout as
// official Capacitor 9 plugins). The legacy .m file in ios/Plugin must NOT
// be inside the SPM target path — mixed Swift + ObjC in one target makes
// SwiftPM resolution fail ("contains mixed language source files").
// (Same fix as SnabbOffert commit d0013a9; the .swift classes register via
// CAPBridgedPlugin, so the .m files are not needed by SPM.)
import PackageDescription
let package = Package(
    name: "TalesAudio",
    platforms: [.iOS(.v16)],
    products: [.library(name: "TalesAudio", targets: ["TalesAudio"])],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios"),
        .package(url: "https://github.com/weichsel/ZIPFoundation.git", from: "0.9.19")
    ],
    targets: [.target(name: "TalesAudio",
        dependencies: [.product(name: "Capacitor", package: "capacitor-ios"),
                       .product(name: "Cordova", package: "capacitor-ios"),
                       .product(name: "ZIPFoundation", package: "ZIPFoundation")],
        path: "ios/Sources/TalesAudio")]
)
