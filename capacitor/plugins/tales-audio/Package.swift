// swift-tools-version: 5.9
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
        path: "ios/Plugin")]
)
