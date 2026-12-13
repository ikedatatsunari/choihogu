import AppIntents
import Foundation

// ショートカット・Siri・アクションボタンから「ちょいほぐ」を開く。
// どれもアプリの URL（choihogu://shortcut?to=...）を開き、続きはアプリ側で処理する。

@available(iOS 18.0, *)
struct HoguOneMinuteIntent: AppIntent {
  static let title: LocalizedStringResource = "1分ほぐす"
  static let description = IntentDescription("ちょいほぐで、1分の声ガイドをはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=1min")!))
  }
}

@available(iOS 18.0, *)
struct HoguThreeMinutesIntent: AppIntent {
  static let title: LocalizedStringResource = "3分ほぐす"
  static let description = IntentDescription("ちょいほぐで、3分の声ガイドをはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=3min")!))
  }
}

@available(iOS 18.0, *)
struct HoguCourseIntent: AppIntent {
  static let title: LocalizedStringResource = "今日のコースをはじめる"
  static let description = IntentDescription("取り組み中の目的別コースの、今日の分をはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=course")!))
  }
}

@available(iOS 18.0, *)
struct HoguEyesIntent: AppIntent {
  static let title: LocalizedStringResource = "目の休憩"
  static let description = IntentDescription("ちょいほぐで、目の休憩ガイドをはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=eyes")!))
  }
}

@available(iOS 18.0, *)
struct HoguBreathIntent: AppIntent {
  static let title: LocalizedStringResource = "1分の呼吸"
  static let description = IntentDescription("ちょいほぐで、1分の呼吸ガイドをはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=breath")!))
  }
}

@available(iOS 18.0, *)
struct HoguFocusIntent: AppIntent {
  static let title: LocalizedStringResource = "集中タイマーをはじめる"
  static let description = IntentDescription("ちょいほぐの集中タイマーをはじめます")

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "choihogu://shortcut?to=focus")!))
  }
}

@available(iOS 18.0, *)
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
      intent: HoguFocusIntent(),
      phrases: ["\(.applicationName)で集中する", "\(.applicationName)の集中タイマー"],
      shortTitle: "集中タイマー",
      systemImageName: "timer"
    )
  }
}
