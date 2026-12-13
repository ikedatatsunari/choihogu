Pod::Spec.new do |s|
  s.name           = 'HeadphoneMotion'
  s.version        = '1.0.0'
  s.summary        = 'AirPods head pitch for posture nudges'
  s.description    = 'Reads head pitch from AirPods with CMHeadphoneMotionManager'
  s.author         = ''
  s.homepage       = 'https://choihogu.netlify.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreMotion'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
