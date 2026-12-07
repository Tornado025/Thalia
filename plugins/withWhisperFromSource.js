// whisper.rn ships a prebuilt iOS whisper.cpp, which ignores our patch to cpp/whisper.cpp (the
// 444-token decoder cap, see patches/whisper.rn+0.7.4.patch). Its podspec compiles from source when
// RNWHISPER_BUILD_FROM_SOURCE=1 at pod install, so set that at the top of the generated Podfile.
// Android always compiles whisper.cpp from source.
const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('expo/config-plugins')

const LINE = "ENV['RNWHISPER_BUILD_FROM_SOURCE'] = '1'"

module.exports = function withWhisperFromSource(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile')
      const src = fs.readFileSync(podfile, 'utf8')
      if (!src.includes(LINE)) fs.writeFileSync(podfile, `${LINE}\n${src}`)
      return cfg
    },
  ])
}
