Pod::Spec.new do |s|
  s.name           = 'MoveVideo'
  s.version        = '1.0.0'
  s.summary        = 'Plays the bundled clips of the moves'
  s.description    = 'Plays silent bundled clips without touching the audio session'
  s.author         = ''
  s.homepage       = 'https://choihogu.netlify.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
