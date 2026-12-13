Pod::Spec.new do |s|
  s.name           = 'AppEnv'
  s.version        = '1.0.0'
  s.summary        = 'Tells whether the app runs from TestFlight'
  s.description    = 'Checks the App Store receipt name to detect TestFlight installs'
  s.author         = ''
  s.homepage       = 'https://choihogu.netlify.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
