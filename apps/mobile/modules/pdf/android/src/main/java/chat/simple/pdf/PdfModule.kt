package chat.simple.pdf

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** Vẽ trang PDF bằng bộ đọc có sẵn trong Android, nên app không phải mang theo thư viện nặng. */
class PdfModule : Module() {
  private val open = mutableMapOf<String, PdfRenderer>()

  private fun rendererOf(uri: String): PdfRenderer = open.getOrPut(uri) {
    val file = File(requireNotNull(Uri.parse(uri).path))
    val source = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    try {
      PdfRenderer(source)
    } catch (error: Exception) {
      source.close()
      throw error
    }
  }

  private fun folder() =
    File(requireNotNull(appContext.reactContext).cacheDir, "pdf").apply { mkdirs() }

  private fun draw(uri: String, index: Int, wanted: Int): String {
    val target = File(folder(), "${Integer.toHexString(uri.hashCode())}-$index-$wanted.jpg")
    if (target.exists()) return Uri.fromFile(target).toString()
    // Đã đóng file thì thôi, không mở lại chỉ để vẽ một trang không ai xem.
    requireNotNull(open[uri]).openPage(index).use { page ->
      val ratio = page.height.toDouble() / max(1, page.width)
      // Trang rất dài hoặc phóng rất to thì giới hạn số điểm ảnh, để không hết bộ nhớ.
      val width = minOf(wanted.toDouble(), sqrt(MAX_PIXELS / ratio)).roundToInt().coerceAtLeast(1)
      val height = (width * ratio).roundToInt().coerceAtLeast(1)
      val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      try {
        bitmap.eraseColor(Color.WHITE)
        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        val partial = File(target.path + ".part")
        partial.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, QUALITY, it) }
        partial.renameTo(target)
      } finally {
        bitmap.recycle()
      }
    }
    return Uri.fromFile(target).toString()
  }

  private fun closeAll() = synchronized(open) {
    open.values.forEach { it.close() }
    open.clear()
  }

  // Bộ đọc của Android chỉ cho mở một trang mỗi lúc, nên mọi lần gọi đều xếp hàng.
  override fun definition() = ModuleDefinition {
    Name("SimplePdf")
    AsyncFunction("open") { uri: String ->
      synchronized(open) {
        val renderer = rendererOf(uri)
        List(renderer.pageCount) { index ->
          renderer.openPage(index).use { mapOf("width" to it.width, "height" to it.height) }
        }
      }
    }
    AsyncFunction("draw") { uri: String, page: Int, width: Int ->
      synchronized(open) { draw(uri, page, width) }
    }
    AsyncFunction("close") { uri: String ->
      synchronized(open) { open.remove(uri)?.close() }
      Unit
    }
    OnDestroy { closeAll() }
  }

  private companion object {
    const val MAX_PIXELS = 12_000_000.0
    const val QUALITY = 88
  }
}
