/**
 * Mã này đổi thì phải cài lại app mới nhận được cập nhật qua mạng. Vì vậy chỉ tính những gì làm đổi
 * phần native: số phiên bản, câu lệnh và thư mục `android`, `ios` do máy sinh ra thì không.
 */
module.exports = {
  sourceSkips: ['ExpoConfigVersions', 'PackageJsonScriptsAll', 'GitIgnore'],
  ignorePaths: ['android/**/*', 'ios/**/*', 'eas.json'],
}
