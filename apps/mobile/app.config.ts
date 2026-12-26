import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { LOGO_COLORS } from '@simple/brand/logo'
import type { ExpoConfig } from 'expo/config'
import { version } from './package.json'

/** Bản dùng thử trên máy lập trình cần nối tới máy chủ không có HTTPS. Bản phát hành thì không. */
const plainHttp = process.env.SIMPLE_PLAIN_HTTP === '1'
const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number)
/** Cửa hàng cần một số nguyên tăng dần cho mỗi bản cài. */
const build = major * 10_000 + minor * 100 + patch

/** Dự án trên Expo, nơi giữ các bản cập nhật qua mạng. Chưa có mã dự án thì app không hỏi cập nhật. */
const EXPO = { owner: 'hidavidtungs-team', projectId: 'e46085fc-4632-4db0-8f16-72a5b42bce76' }
const CHANNEL = 'preview'

/** Lấy từ Firebase, thiếu file này thì app vẫn chạy nhưng không nhận được thông báo. */
const GOOGLE_SERVICES = 'google-services.json'
const hasGoogleServices = existsSync(join(__dirname, GOOGLE_SERVICES))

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
    // Để "Theo máy" đọc được nền tối của iPhone. Người dùng chọn Sáng hay Tối thì app tự ép lại.
    userInterfaceStyle: 'automatic',
    bundleIdentifier: 'chat.simple.app',
    buildNumber: `${build}`,
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'chat.simple.app',
    versionCode: build,
    adaptiveIcon: {
      foregroundImage: './assets/icon-front.png',
      monochromeImage: './assets/icon-front.png',
      backgroundColor: LOGO_COLORS.ink,
    },
    allowBackup: false,
    ...(hasGoogleServices && { googleServicesFile: `./${GOOGLE_SERVICES}` }),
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
    [
      'expo-notifications',
      { icon: './assets/icon-notice.png', color: LOGO_COLORS.ink, defaultChannel: 'messages' },
    ],
    // Thanh ba nút trong suốt hẳn, không phủ một lớp xám lên khung chat.
    ['expo-navigation-bar', { enforceContrast: false, style: 'dark' }],
  ],
  // Mã này tính từ mọi phần viết riêng cho Android và iPhone, nên bản cập nhật chỉ tới máy chạy được nó.
  runtimeVersion: { policy: 'fingerprint' },
  updates: EXPO.projectId
    ? {
        url: `https://u.expo.dev/${EXPO.projectId}`,
        requestHeaders: { 'expo-channel-name': CHANNEL },
        // Mở app là dùng ngay bản đang có, bản mới tải ngầm.
        fallbackToCacheTimeout: 0,
      }
    : { enabled: false },
  owner: EXPO.owner,
  ...(EXPO.projectId && { extra: { eas: { projectId: EXPO.projectId } } }),
  experiments: { typedRoutes: false, reactCompiler: true },
}

export default config
