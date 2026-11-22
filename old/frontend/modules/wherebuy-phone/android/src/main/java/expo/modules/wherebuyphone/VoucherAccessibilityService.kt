package expo.modules.wherebuyphone

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import java.security.MessageDigest

class VoucherAccessibilityService : AccessibilityService() {
  companion object { var instance: VoucherAccessibilityService? = null; private set }
  private val handler = Handler(Looper.getMainLooper())
  private var stopButton: Button? = null
  private var ledger = ClaimLedger()
  private var started = 0L
  private var enteredShopee = false
  private var collecting = false
  private var navStep = 0
  private var idleTicks = 0
  private var pending: Pair<String, Long>? = null
  private var awaitingChange: Pair<String, Long>? = null
  private var afterChangeReason = "unsupported_screen"
  private val tick = object : Runnable {
    override fun run() {
      if (!PhoneRun.running) return
      try { advance() } catch (_: Exception) { finish("screen_read_failed") }
      if (PhoneRun.running) handler.postDelayed(this, 800)
    }
  }

  override fun onServiceConnected() { instance = this }
  // A single timed loop owns actions. Event storms cannot create duplicate clicks.
  override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit
  override fun onInterrupt() { finish("service_interrupted") }
  override fun onDestroy() {
    finish("service_disabled")
    if (instance === this) instance = null
    super.onDestroy()
  }

  fun startRun(autoClaim: Boolean) {
    check(!PhoneRun.running) { "A collection run is already active." }
    check(!getSystemService(KeyguardManager::class.java).isKeyguardLocked) { "Unlock your phone first." }
    val launch = packageManager.getLaunchIntentForPackage(VoucherRules.TARGET)
      ?: error("Install Shopee Singapore on this phone first.")
    ledger = ClaimLedger(); enteredShopee = false; collecting = false; navStep = 0; idleTicks = 0
    pending = null; awaitingChange = null; started = SystemClock.elapsedRealtime()
    PhoneRun.reset(autoClaim)
    try {
      showStopButton()
      startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      handler.postDelayed(tick, 1000)
    } catch (error: Exception) {
      finish("could_not_open_shopee")
      throw error
    }
  }

  fun finish(reason: String) {
    if (PhoneRun.running) {
      pending?.let { updateResult(it.first, "claim_unknown", "Run stopped before same-card confirmation: $reason") }
      PhoneRun.running = false; PhoneRun.reason = reason
    }
    pending = null; awaitingChange = null
    handler.removeCallbacks(tick)
    stopButton?.let { runCatching { getSystemService(WindowManager::class.java).removeView(it) } }
    stopButton = null
  }

  private fun showStopButton() {
    val button = Button(this).apply {
      text = "WhereBuy · Stop"
      setTextColor(Color.WHITE); setBackgroundColor(Color.rgb(140, 30, 45))
      contentDescription = "Stop WhereBuy voucher collection"
      setOnClickListener { finish("stopped_by_user") }
    }
    val params = WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      android.graphics.PixelFormat.TRANSLUCENT).apply { gravity = Gravity.TOP or Gravity.END; y = 100 }
    getSystemService(WindowManager::class.java).addView(button, params)
    stopButton = button
  }

  private fun advance() {
    val now = SystemClock.elapsedRealtime()
    if (now - started >= 60_000) { finish("time_limit"); return }
    if (getSystemService(KeyguardManager::class.java).isKeyguardLocked) { finish("phone_locked"); return }
    val root = rootInActiveWindow
    if (root == null || root.packageName?.toString() != VoucherRules.TARGET) {
      if (enteredShopee) finish("left_shopee")
      else if (now - started > 10_000) finish("shopee_did_not_open")
      return
    }
    enteredShopee = true
    val nodes = descendants(root, 600)
    val screenLabels = nodes.flatMap(::labels).distinct()
    VoucherRules.barrier(screenLabels, nodes.any { it.isPassword })?.let { finish(it); return }
    val screenKey = hash(screenLabels.joinToString("|"))
    awaitingChange?.let { (before, deadline) ->
      if (screenKey == before) {
        if (now >= deadline) finish(afterChangeReason)
        return
      }
      awaitingChange = null
    }
    val cards = readCards(nodes)
    cards.forEach { card ->
      if (PhoneRun.vouchers.size < 100 || PhoneRun.vouchers.containsKey(card.data.key)) {
        val old = PhoneRun.vouchers[card.data.key]
        if (old == null || old["status"] == "discovered") {
          PhoneRun.vouchers[card.data.key] = mapOf("id" to card.data.key, "description" to card.data.text,
            "status" to card.data.state, "eligibility" to "unknown", "source" to "android_accessibility",
            "detail" to "Observed in the visible Shopee screen; pricing rules are not verified.")
        }
      }
    }
    pending?.let { (key, deadline) ->
      val result = VoucherRules.confirmation(key, cards.map { it.data })
      if (result != null) {
        updateResult(key, result, "The same unique voucher card changed to an explicit owned or unavailable state.")
        pending = null
      } else if (now >= deadline) {
        finish("claim_uncertain")
      }
      return
    }
    if (cards.isNotEmpty()) { collecting = true; idleTicks = 0 }
    if (collecting) {
      PhoneRun.reason = "reading_vouchers"
      if (PhoneRun.autoClaim) {
        val chosen = ledger.next(cards.map { it.data })
        if (chosen != null) {
          if (!ledger.reserve(chosen.key)) { finish("claim_limit"); return }
          // Reserve before clicking. Never retry a claim whose outcome is unknown.
          PhoneRun.claims = ledger.count
          pending = chosen.key to (now + 4000)
          updateResult(chosen.key, "claiming", "Claim action attempted; waiting for the same card to confirm.")
          val target = cards.single { it.data.key == chosen.key }.button
          if (target == null || !target.refresh() || !target.isVisibleToUser || !target.isEnabled ||
            !target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) finish("claim_uncertain")
          return
        }
      }
      if (PhoneRun.scrolls >= 3) { finish("scroll_limit"); return }
      val scrollable = nodes.filter { it.isScrollable && it.isVisibleToUser && it.isEnabled }
      if (scrollable.size != 1) { finish("no_supported_scroll"); return }
      if (!scrollable.single().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) {
        finish("end_of_visible_list"); return
      }
      PhoneRun.scrolls++
      awaitingChange = screenKey to (now + 3200)
      afterChangeReason = "no_more_accessible_vouchers"
      return
    }
    // Fixed navigation only. No generic pop-up dismissal, Buy/Redeem or coordinate taps.
    for (step in navStep until VoucherRules.navigation.size) {
      val targets = nodes.filter { node -> labels(node).any { it.lowercase() in VoucherRules.navigation[step] } }
        .mapNotNull(::clickableAncestor).filter { it.isEnabled }
        .filter { target -> descendants(target, 20).flatMap(::labels).all { it.lowercase() in VoucherRules.navigation[step] } }
        .distinctBy(::bounds)
      if (targets.size != 1) continue
      navStep = step + 1
      if (!targets.single().performAction(AccessibilityNodeInfo.ACTION_CLICK)) { finish("navigation_failed"); return }
      PhoneRun.reason = "opening_vouchers"
      awaitingChange = screenKey to (now + 4000); afterChangeReason = "navigation_unconfirmed"
      return
    }
    idleTicks++
    if (idleTicks >= 4) finish("unsupported_screen")
  }

  private data class CardNode(val data: PhoneCard, val button: AccessibilityNodeInfo?)
  private fun readCards(nodes: List<AccessibilityNodeInfo>): List<CardNode> {
    val result = linkedMapOf<String, CardNode>()
    for (node in nodes) {
      val nodeLabels = labels(node)
      if (!nodeLabels.any { VoucherRules.claim.matches(it) || VoucherRules.owned.matches(it) || it.equals("expired", true) }) continue
      var parent: AccessibilityNodeInfo? = node.parent
      for (depth in 0..3) {
        val group = parent ?: break
        val members = descendants(group, 80)
        val text = members.flatMap(::labels).distinct()
        val controlNodes = members.filter { n -> labels(n).any { VoucherRules.claim.matches(it) || VoucherRules.owned.matches(it) } }
        // Allow a button and its label child, but never an aggregate containing two cards.
        val controls = controlNodes.map { n -> clickableAncestor(n) ?: n }.distinctBy { bounds(it) }
        val terms = VoucherRules.terms(text)
        if (controls.size <= 1 && VoucherRules.isVoucher(terms)) {
          val button = if (nodeLabels.any { VoucherRules.claim.matches(it) }) clickableAncestor(node)?.takeIf { target ->
            val buttonLabels = descendants(target, 20).flatMap(::labels)
            buttonLabels.isNotEmpty() && buttonLabels.all { VoucherRules.claim.matches(it) }
          } else null
          val key = hash(terms)
          val data = PhoneCard(key, terms, VoucherRules.state(text), button?.isEnabled == true)
          // Bounds identify this observation only; monetary terms identify the voucher across redraws.
          result["$key|${bounds(group)}"] = CardNode(data, button)
          break
        }
        parent = group.parent
      }
    }
    return result.values.toList()
  }

  private fun clickableAncestor(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    var current: AccessibilityNodeInfo? = node
    repeat(3) {
      val n = current ?: return null
      if (n.isClickable && n.isVisibleToUser && !n.isEditable) return n
      current = n.parent
    }
    return null
  }
  private fun descendants(root: AccessibilityNodeInfo, limit: Int): List<AccessibilityNodeInfo> {
    val result = mutableListOf<AccessibilityNodeInfo>()
    val queue = java.util.ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.add(root to 0)
    while (queue.isNotEmpty() && result.size < limit) {
      val (node, depth) = queue.removeFirst()
      if (!node.isVisibleToUser) continue
      result.add(node)
      if (node.childCount > 100 || (depth >= 20 && node.childCount > 0)) return emptyList()
      if (depth < 20) for (index in 0 until minOf(node.childCount, 100)) {
        node.getChild(index)?.let { queue.add(it to depth + 1) }
      }
    }
    // Never act on a partial tree: an omitted second card could otherwise look unique.
    return if (queue.isEmpty()) result else emptyList()
  }
  private fun labels(node: AccessibilityNodeInfo): List<String> =
    if (node.isPassword || node.isEditable) emptyList() else
      listOfNotNull(node.text?.toString(), node.contentDescription?.toString())
        .map(VoucherRules::normal).filter { it.isNotEmpty() }.distinct()
  private fun bounds(node: AccessibilityNodeInfo): String = android.graphics.Rect().also { node.getBoundsInScreen(it) }.toShortString()
  private fun hash(text: String): String = MessageDigest.getInstance("SHA-256").digest(text.toByteArray())
    .joinToString("") { "%02x".format(it.toInt() and 255) }
  private fun updateResult(key: String, status: String, detail: String) {
    val old = PhoneRun.vouchers[key] ?: return
    PhoneRun.vouchers[key] = old + mapOf("status" to status, "detail" to detail, "observedAt" to System.currentTimeMillis())
  }
}
