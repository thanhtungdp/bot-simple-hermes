# Simple trên điện thoại

App Expo (React Native) cho Android và iPhone, chia hai cột trên máy gập. Phần chat dùng chung với
web nằm ở `packages/chat-core`, màu sắc ở `packages/brand`, chữ ở `packages/i18n`.

App có phần native riêng (`modules/fold`, `modules/pdf`) nên không chạy được bằng Expo Go.

## Đóng bản cài Android

Cần JDK 21 và Android SDK, không cần Expo cloud.

```sh
npx expo prebuild -p android
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

File cài nằm ở `android/app/build/outputs/apk/release`. Đóng xong thì chạy `pnpm ota --installed` rồi
commit `installed.json`.

Muốn nối tới máy chủ không có HTTPS khi lập trình thì đặt `SIMPLE_PLAIN_HTTP=1` trước khi prebuild.

## Cập nhật qua mạng

```sh
EXPO_TOKEN=… pnpm ota "Sửa lỗi bàn phím"
```

Máy đã cài app tự tải bản mới ngầm rồi mời khởi động lại. Cách này chỉ gửi được phần JavaScript. Đổi
thư viện native, quyền, biểu tượng hay `modules/` thì lệnh trên dừng lại, và phải gửi bản cài mới.
