# The app's icon, which can match somebody's popcorn box.
Pod::Spec.new do |s|
  s.name           = 'PhoneIcon'
  s.version        = '1.0.0'
  s.summary        = "The app's icon"
  s.description    = "The app's icon"
  s.license        = 'MIT'
  s.author         = 'Popcornheads'
  s.homepage       = 'https://github.com/fdsimms/popcornheads'
  s.platforms      = { :ios => '17.2' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,c,swift}'
end
