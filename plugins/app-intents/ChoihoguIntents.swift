import AppIntents
import Foundation
import UIKit

// ショートカット・Siri・アクションボタンから「ちょいほぐ」を開く。
// アプリを前面に出してから、アプリ自身の URL（choihogu://shortcut?to=...）を開き、続きはアプリ側で処理する。
// （OpenURLIntent は独自の URL を開けないため使わない。起動直後は受け取り側の準備が
//   できていないことがあるので、少し間をおいて何度か送り、重複はアプリ側で捨てる）

enum HoguIntentRouter {
  @MainActor
  static func open(_ to: String) {
    guard let url = URL(string: "choihogu://shortcut?to=\(to)") else { return }
    Task { @MainActor in
      for ms in [400, 1100, 1500] {
        try? await Task.sleep(nanoseconds: UInt64(ms) * 1_000_000)
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
      }
    }
  }
}

@available(iOS 16.0, *)
struct HoguOneMinuteIntent: AppIntent {
  static let title: LocalizedStringResource = "1分ほぐす"
  static let description = IntentDescription("ちょいほぐで、1分の声ガイドをはじめます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("1min")
    return .result()
  }
}

@available(iOS 16.0, *)
struct HoguThreeMinutesIntent: AppIntent {
  static let title: LocalizedStringResource = "3分ほぐす"
  static let description = IntentDescription("ちょいほぐで、3分の声ガイドをはじめます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("3min")
    return .result()
  }
}

@available(iOS 16.0, *)
struct HoguCourseIntent: AppIntent {
  static let title: LocalizedStringResource = "今日のコースをはじめる"
  static let description = IntentDescription("取り組み中の目的別コースの、今日の分をはじめます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("course")
    return .result()
  }
}

@available(iOS 16.0, *)
struct HoguEyesIntent: AppIntent {
  static let title: LocalizedStringResource = "目の休憩"
  static let description = IntentDescription("ちょいほぐで、目の休憩ガイドをはじめます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("eyes")
    return .result()
  }
}

@available(iOS 16.0, *)
struct HoguBreathIntent: AppIntent {
  static let title: LocalizedStringResource = "1分の呼吸"
  static let description = IntentDescription("ちょいほぐで、1分の呼吸ガイドをはじめます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("breath")
    return .result()
  }
}

@available(iOS 16.0, *)
struct HoguPostureIntent: AppIntent {
  static let title: LocalizedStringResource = "姿勢キープをはじめる"
  static let description = IntentDescription("ちょいほぐの姿勢キープモードを開きます")

  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    HoguIntentRouter.open("posture")
    return .result()
  }
}

@available(iOS 16.0, *)
struct ChoihoguShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: HoguOneMinuteIntent(),
      phrases: ["\(.applicationName)で1分ほぐす", "\(.applicationName)をはじめる", "\(.applicationName)でほぐす"],
      shortTitle: "1分ほぐす",
      systemImageName: "figure.cooldown"
    )
    AppShortcut(
      intent: HoguThreeMinutesIntent(),
      phrases: ["\(.applicationName)で3分ほぐす"],
      shortTitle: "3分ほぐす",
      systemImageName: "figure.flexibility"
    )
    AppShortcut(
      intent: HoguCourseIntent(),
      phrases: ["\(.applicationName)で今日のコース", "\(.applicationName)のコースをはじめる"],
      shortTitle: "今日のコース",
      systemImageName: "calendar"
    )
    AppShortcut(
      intent: HoguEyesIntent(),
      phrases: ["\(.applicationName)で目の休憩"],
      shortTitle: "目の休憩",
      systemImageName: "eye"
    )
    AppShortcut(
      intent: HoguBreathIntent(),
      phrases: ["\(.applicationName)で深呼吸", "\(.applicationName)で呼吸"],
      shortTitle: "1分の呼吸",
      systemImageName: "wind"
    )
    AppShortcut(
      intent: HoguPostureIntent(),
      phrases: ["\(.applicationName)で姿勢キープ", "\(.applicationName)の姿勢チェック"],
      shortTitle: "姿勢キープ",
      systemImageName: "airpods"
    )
  }
}
