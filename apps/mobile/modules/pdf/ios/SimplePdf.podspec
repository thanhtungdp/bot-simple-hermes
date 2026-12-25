Pod::Spec.new do |s|
  s.name = 'SimplePdf'
  s.version = '1.0.0'
  s.summary = 'Xem PDF trong Simple'
  s.license = 'MIT'
  s.author = 'Simple'
  s.homepage = 'https://github.com/thanhtungdp/bot-simple-hermes'
  s.platforms = { :ios => '16.4' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
