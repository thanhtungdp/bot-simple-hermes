import ExpoModulesCore
import PDFKit

private let maxPixels = 12_000_000.0
private let quality = 0.88

private class UnreadableException: Exception, @unchecked Sendable {
  override var reason: String { "The PDF is broken or locked" }
}

/// Vẽ trang PDF bằng PDFKit có sẵn trong iOS. Cùng cách gọi với bản Android.
public class PdfModule: Module {
  // Mọi lần gọi đều xếp hàng, vì một tài liệu không vẽ được hai trang cùng lúc.
  private let queue = DispatchQueue(label: "chat.simple.pdf", qos: .userInitiated)
  private var documents: [String: PDFDocument] = [:]

  public func definition() -> ModuleDefinition {
    Name("SimplePdf")

    AsyncFunction("open") { (uri: String) -> [[String: Double]] in
      guard let url = URL(string: uri), let document = PDFDocument(url: url), !document.isLocked
      else { throw UnreadableException() }
      self.documents[uri] = document
      return (0..<document.pageCount).map { index in
        let size = self.size(of: document.page(at: index))
        return ["width": size.width, "height": size.height]
      }
    }.runOnQueue(queue)

    AsyncFunction("draw") { (uri: String, page: Int, width: Int) -> String in
      try self.draw(uri: uri, index: page, wanted: Double(width))
    }.runOnQueue(queue)

    AsyncFunction("close") { (uri: String) in
      self.documents[uri] = nil
    }.runOnQueue(queue)
  }

  /// Kích thước như mắt thấy, tức là sau khi xoay trang.
  private func size(of page: PDFPage?) -> CGSize {
    guard let page else { return CGSize(width: 1, height: 1) }
    let box = page.bounds(for: .cropBox)
    let turned = page.rotation % 180 != 0
    return CGSize(
      width: max(1, turned ? box.height : box.width),
      height: max(1, turned ? box.width : box.height)
    )
  }

  private func draw(uri: String, index: Int, wanted: Double) throws -> String {
    guard let page = documents[uri]?.page(at: index) else { throw UnreadableException() }
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent("pdf")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let name = uri.utf8.reduce(UInt64(5381)) { $0 &* 33 &+ UInt64($1) }
    let target = folder.appendingPathComponent("\(name)-\(index)-\(Int(wanted)).jpg")
    if FileManager.default.fileExists(atPath: target.path) { return target.absoluteString }

    let size = size(of: page)
    let ratio = size.height / size.width
    // Trang rất dài hoặc phóng rất to thì giới hạn số điểm ảnh, để không hết bộ nhớ.
    let width = max(1, min(wanted, (maxPixels / ratio).squareRoot()).rounded())
    let canvas = CGSize(width: width, height: max(1, (width * ratio).rounded()))
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let data = UIGraphicsImageRenderer(size: canvas, format: format)
      .jpegData(withCompressionQuality: quality) { context in
        UIColor.white.setFill()
        context.fill(CGRect(origin: .zero, size: canvas))
        context.cgContext.translateBy(x: 0, y: canvas.height)
        context.cgContext.scaleBy(x: canvas.width / size.width, y: -canvas.height / size.height)
        page.draw(with: .cropBox, to: context.cgContext)
      }
    try data.write(to: target, options: .atomic)
    return target.absoluteString
  }
}
