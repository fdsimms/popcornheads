# Keeps iOS from offering to undo typing when the phone is shaken.
Pod::Spec.new do |s|
  s.name           = 'PhoneShake'
  s.version        = '1.0.0'
  s.summary        = 'A shake is for the site'
  s.description    = 'A shake is for the site'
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
