package chat.simple.fold

import android.app.Activity
import androidx.core.content.ContextCompat
import androidx.core.util.Consumer
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Báo vị trí bản lề trong cửa sổ, tính theo dp. Máy không gập thì luôn là `null`. */
class FoldModule : Module() {
  private var tracker: WindowInfoTrackerCallbackAdapter? = null
  private var watched: Activity? = null
  private var latest: Map<String, Any>? = null

  private val listener = Consumer<WindowLayoutInfo> { info ->
    val density = watched?.resources?.displayMetrics?.density ?: return@Consumer
    val fold = info.displayFeatures.filterIsInstance<FoldingFeature>().firstOrNull()
    val next = fold?.let {
      mapOf(
        "left" to it.bounds.left / density,
        "top" to it.bounds.top / density,
        "right" to it.bounds.right / density,
        "bottom" to it.bounds.bottom / density,
        "vertical" to (it.orientation == FoldingFeature.Orientation.VERTICAL),
        "separating" to it.isSeparating,
      )
    }
    if (next != latest) {
      latest = next
      sendEvent("onChange", mapOf("fold" to next))
    }
  }

  private fun watch() {
    val activity = appContext.currentActivity ?: return
    if (activity === watched) return
    unwatch()
    watched = activity
    tracker = WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(activity)).also {
      it.addWindowLayoutInfoListener(activity, ContextCompat.getMainExecutor(activity), listener)
    }
  }

  private fun unwatch() {
    tracker?.removeWindowLayoutInfoListener(listener)
    tracker = null
    watched = null
  }

  override fun definition() = ModuleDefinition {
    Name("SimpleFold")
    Events("onChange")
    Function("current") { latest }
    OnCreate { watch() }
    OnActivityEntersForeground { watch() }
    OnActivityDestroys { unwatch() }
    OnDestroy { unwatch() }
  }
}
