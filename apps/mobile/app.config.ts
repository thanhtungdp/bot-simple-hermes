import { LOGO_COLORS } from '@simple/brand/logo'
import type { ExpoConfig } from 'expo/config'
import { version } from './package.json'

/** Bản dùng thử trên máy lập trình cần nối tới máy chủ không có HTTPS. Bản phát hành thì không. */
const plainHttp = process.env.SIMPLE_PLAIN_HTTP === '1'
const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number)

const MICROPHONE = 'Simple dùng micro để ghi tin thoại.'

const config: ExpoConfig = {
  name: 'Simple',
  slug: 'simple',
  scheme: 'simple',
  version,
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: 'chat.simple.app',
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'chat.simple.app',
    versionCode: major * 10_000 + minor * 100 + patch,
    adaptiveIcon: {
      foregroundImage: './assets/icon-front.png',
      monochromeImage: './assets/icon-front.png',
      backgroundColor: LOGO_COLORS.ink,
    },
    allowBackup: false,
    // Chỉ công cụ gỡ lỗi mới cần vẽ đè lên app khác.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
    softwareKeyboardLayoutMode: 'resize',
  },
  plugins: [
    ['expo-router', { root: './src/app' }],
    [
      'expo-splash-screen',
      { image: './assets/icon-front.png', imageWidth: 240, backgroundColor: LOGO_COLORS.ink },
    ],
    [
      'expo-font',
      {
        android: {
          fonts: [
            {
              fontFamily: 'Be Vietnam Pro',
              fontDefinitions: [400, 600, 700].map((weight) => ({
                path: `./assets/fonts/BeVietnamPro_${weight}.ttf`,
                weight,
              })),
            },
          ],
        },
        ios: { fonts: [400, 600, 700].map((w) => `./assets/fonts/BeVietnamPro_${w}.ttf`) },
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: plainHttp,
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
      },
    ],
    'expo-secure-store',
    'expo-localization',
    ['expo-audio', { microphonePermission: MICROPHONE }],
    [
      'expo-image-picker',
      {
        photosPermission: 'Simple mở thư viện ảnh để bạn chọn ảnh gửi đi.',
        cameraPermission: 'Simple mở máy ảnh để bạn chụp và gửi.',
        // Để `false` thì plugin này gỡ luôn quyền micro mà tin thoại cần.
        microphonePermission: MICROPHONE,
      },
    ],
    ['expo-notifications', { color: LOGO_COLORS.ink }],
  ],
  experiments: { typedRoutes: false, reactCompiler: true },
}

export default config
