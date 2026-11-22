package expo.modules.wherebuyphone

import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WhereBuyPhoneModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WhereBuyPhone")
    AsyncFunction("status") {
      val context = requireNotNull(appContext.reactContext)
      PhoneRun.snapshot() + mapOf(
        "available" to true,
        "enabled" to (VoucherAccessibilityService.instance != null),
        "shopeeInstalled" to (context.packageManager.getLaunchIntentForPackage(VoucherRules.TARGET) != null)
      )
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("openSettings") {
      val activity = requireNotNull(appContext.currentActivity) { "Open WhereBuy before changing accessibility settings." }
      activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("start") { autoClaim: Boolean, consent: Boolean ->
      require(consent) { "Read and accept the screen-access disclosure first." }
      requireNotNull(appContext.currentActivity) { "Start collection from WhereBuy." }
      val service = requireNotNull(VoucherAccessibilityService.instance) { "Enable WhereBuy in Android accessibility settings first." }
      service.startRun(autoClaim)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("stop") {
      VoucherAccessibilityService.instance?.finish("stopped_by_user")
    }.runOnQueue(Queues.MAIN)
  }
}

object PhoneRun {
  var running = false
  var reason = "not_started"
  var claims = 0
  var scrolls = 0
  var startedAt = 0L
  var autoClaim = false
  val vouchers = linkedMapOf<String, Map<String, Any>>()
  fun reset(claim: Boolean) {
    running = true; reason = "opening_shopee"; claims = 0; scrolls = 0
    startedAt = System.currentTimeMillis(); autoClaim = claim; vouchers.clear()
  }
  fun snapshot(): Map<String, Any> = mapOf("running" to running, "reason" to reason,
    "claimsAttempted" to claims, "scrolls" to scrolls, "startedAt" to startedAt,
    "autoClaim" to autoClaim, "vouchers" to vouchers.values.toList())
}
