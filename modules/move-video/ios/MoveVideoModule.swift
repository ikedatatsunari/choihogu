import AVFoundation
import ExpoModulesCore
import UIKit

/// 体操の人物の動画（アプリに同梱・音声トラックなし）を流すだけの部品。
/// 音の設定（AVAudioSession）には触れない。触れると、声の案内のあいだ音楽を小さくする設定が消えるため。
public class MoveVideoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MoveVideo")

    View(MoveVideoView.self) {
      Prop("uri") { (view: MoveVideoView, uri: String) in
        view.uri = uri
      }
      /// 最後まで流れたら戻る位置（秒）
      Prop("loopFrom") { (view: MoveVideoView, sec: Double) in
        view.loopFrom = sec
      }
      Prop("paused") { (view: MoveVideoView, paused: Bool) in
        view.paused = paused
      }
      /// 値が変わったら最初から流す
      Prop("resetKey") { (view: MoveVideoView, key: String) in
        view.resetKey = key
      }
      OnViewDidUpdateProps { (view: MoveVideoView) in
        view.apply()
      }
    }
  }
}

public class MoveVideoView: ExpoView {
  var uri = ""
  var loopFrom = 0.0
  var paused = false
  var resetKey = ""

  private let player = AVPlayer()
  private let playerLayer = AVPlayerLayer()
  private var loadedUri = ""
  private var startedKey = ""

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    isUserInteractionEnabled = false
    player.isMuted = true
    player.actionAtItemEnd = .none
    player.allowsExternalPlayback = false
    player.preventsDisplaySleepDuringVideoPlayback = false
    player.automaticallyWaitsToMinimizeStalling = false
    playerLayer.player = player
    playerLayer.videoGravity = .resizeAspect
    layer.addSublayer(playerLayer)

    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(playedToEnd(_:)), name: .AVPlayerItemDidPlayToEndTime, object: nil)
    // アプリの外に出ると動画は止まるので、戻ったら続きから流す
    center.addObserver(self, selector: #selector(resume), name: UIApplication.didBecomeActiveNotification, object: nil)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    playerLayer.frame = bounds
    CATransaction.commit()
  }

  func apply() {
    if uri != loadedUri {
      loadedUri = uri
      startedKey = resetKey
      if let url = URL(string: uri) {
        player.replaceCurrentItem(with: AVPlayerItem(url: url))
      } else {
        player.replaceCurrentItem(with: nil)
      }
    } else if resetKey != startedKey {
      startedKey = resetKey
      seek(to: 0)
    }
    if paused {
      player.pause()
    } else {
      player.play()
    }
  }

  private func seek(to sec: Double) {
    player.seek(to: CMTime(seconds: sec, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
  }

  @objc private func playedToEnd(_ note: Notification) {
    // ほかの場所の動画の知らせも届くので、自分のものだけ
    guard let item = note.object as? AVPlayerItem, item === player.currentItem else { return }
    seek(to: loopFrom)
  }

  @objc private func resume() {
    if !paused {
      player.play()
    }
  }
}
