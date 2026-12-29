// swift-tools-version: 5.9
// TODO: kontrollera Capacitor-versionens SPM-upplägg vid `npx cap add ios`
// (beroendeversionen nedan ska matcha @capacitor/ios i package.json).
import PackageDescription

let package = Package(
    name: "TalesIap",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "TalesIap", targets: ["TalesIap"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "TalesIap",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "Cordova", package: "capacitor-ios"),
            ],
            path: "ios/Plugin"
        )
    ]
)
