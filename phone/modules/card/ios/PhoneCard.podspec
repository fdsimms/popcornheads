# Tonight's card on the Lock Screen: puts it up, and does what its button says (Card.swift).
Pod::Spec.new do |s|
  s.name           = 'PhoneCard'
  s.version        = '1.0.0'
  s.summary        = "Tonight's card on the Lock Screen"
  s.description    = "Tonight's card on the Lock Screen"
  s.license        = 'MIT'
  s.author         = 'Popcornheads'
  s.homepage       = 'https://github.com/fdsimms/popcornheads'
  s.platforms      = { :ios => '17.2' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit', 'AppIntents'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,c,swift}'
end
