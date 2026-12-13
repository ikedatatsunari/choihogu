import ExpoModulesCore

/// TestFlight で入れたアプリか（App Store 版では false）
public class AppEnvModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppEnv")

    Function("isTestFlight") { () -> Bool in
      #if targetEnvironment(simulator)
        return false
      #else
        return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt"
      #endif
    }
  }
}
