import CoreMotion
import ExpoModulesCore

/// AirPods など対応ヘッドホンの頭の傾き（前後＝pitch）を JS に送る。
/// 1秒に4回まで。値は度。
public class HeadphoneMotionModule: Module {
  private let manager = CMHeadphoneMotionManager()
  private let queue = OperationQueue()
  private var lastSent: TimeInterval = 0
  private var running = false

  public func definition() -> ModuleDefinition {
    Name("HeadphoneMotion")
    Events("onPitch")

    Function("isAvailable") { () -> Bool in
      return self.manager.isDeviceMotionAvailable
    }

    /// 0=未確認 1=制限 2=拒否 3=許可
    Function("authorization") { () -> Int in
      return CMHeadphoneMotionManager.authorizationStatus().rawValue
    }

    Function("start") { () -> Bool in
      guard self.manager.isDeviceMotionAvailable else { return false }
      if self.running { return true }
      self.running = true
      self.queue.maxConcurrentOperationCount = 1
      self.manager.startDeviceMotionUpdates(to: self.queue) { [weak self] motion, _ in
        guard let self = self, let m = motion else { return }
        let now = Date().timeIntervalSince1970
        if now - self.lastSent < 0.25 { return }
        self.lastSent = now
        self.sendEvent("onPitch", [
          "pitch": m.attitude.pitch * 180.0 / Double.pi,
          "roll": m.attitude.roll * 180.0 / Double.pi,
          "t": now * 1000.0,
        ])
      }
      return true
    }

    Function("stop") {
      self.running = false
      self.manager.stopDeviceMotionUpdates()
    }

    OnDestroy {
      self.manager.stopDeviceMotionUpdates()
    }
  }
}
