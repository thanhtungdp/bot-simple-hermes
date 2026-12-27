# Simple trên điện thoại

App Expo (React Native) cho Android và iPhone, chia hai cột trên máy gập. Phần chat dùng chung với
web nằm ở `packages/chat-core`, màu sắc ở `packages/brand`, chữ ở `packages/i18n`.

Sửa khung chat thì đọc [bài học về trải nghiệm nhắn tin](../../docs/message-ux.md) trước.

App có phần native riêng (`modules/fold`, `modules/pdf`) nên không chạy được bằng Expo Go.

## Trang sơ đồ tổ chức

Nền kéo thả của mục Sơ đồ là một trang web nằm sẵn trong app (`assets/web/chart.html`), dùng chung mã với
web và không nằm trong kho mã. Lấy mã về, hoặc sửa `apps/web/src/features/chart` hay `chart-app`, thì sinh lại:

```sh
pnpm --filter @simple/mobile build
```

`pnpm ota` và bản đóng trên Expo tự làm bước này.

## Đóng bản cài Android

Cần JDK 21 và Android SDK, không cần Expo cloud.

```sh
pnpm run build
npx expo prebuild -p android
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

File cài nằm ở `android/app/build/outputs/apk/release`. Đóng xong thì chạy `pnpm ota --installed android` rồi
commit `installed.json`.

Bản iPhone đóng trên Expo rồi lên TestFlight:

```bash
eas build --platform ios --profile testflight --auto-submit
pnpm ota --installed ios
```

Muốn nối tới máy chủ không có HTTPS khi lập trình thì đặt `SIMPLE_PLAIN_HTTP=1` trước khi prebuild.

## Cập nhật qua mạng

```sh
EXPO_TOKEN=… pnpm ota "Sửa lỗi bàn phím"
```

Máy đã cài app tự tải bản mới ngầm rồi mời khởi động lại. Cách này chỉ gửi được phần JavaScript. Đổi
thư viện native, quyền, biểu tượng hay `modules/` thì lệnh trên dừng lại, và phải gửi bản cài mới.

## Thông báo đẩy

Máy chủ Simple gửi thông báo qua Expo, Expo chuyển tiếp cho Google (Android) và Apple (iPhone). Máy
chủ cần ra được `https://exp.host`. Mặc định thông báo chỉ có tên người gửi và tên nhóm, muốn hiện
cả nội dung thì bật ở Cài đặt, Hệ thống, Thông báo trên điện thoại.

Để bản Android nhận được thông báo:

1. Tạo dự án Firebase, thêm app Android có tên gói `chat.simple.app`, tải `google-services.json`.
2. Đặt file đó vào `apps/mobile` rồi đóng APK mới. File không nằm trong kho mã, và phải có mặt cả khi
   gửi bản cập nhật qua mạng.
3. Tạo khóa tài khoản dịch vụ trong Firebase và tải lên mục Credentials của dự án trên expo.dev.
   Khóa này là bí mật, không đưa vào kho mã.

Chưa làm các bước trên thì app vẫn chạy bình thường, mục Thông báo trong Cài đặt sẽ ghi là chưa nhận
được.
