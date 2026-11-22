package expo.modules.wherebuyphone

/** Fixed English-language rules. No coordinates, remote commands or model-selected actions. */
object VoucherRules {
  const val TARGET = "com.shopee.sg"
  val claim = Regex("^(claim|collect)( now| voucher)?$", RegexOption.IGNORE_CASE)
  val owned = Regex("^(claimed|collected|saved|already claimed|already collected)$", RegexOption.IGNORE_CASE)
  private val unavailable = Regex("fully (claimed|redeemed)|out of stock|expired|no longer available", RegexOption.IGNORE_CASE)
  private val benefit = Regex("(?:S\\$|SGD|\\$)\\s*\\d|\\d\\s*%|free shipping", RegexOption.IGNORE_CASE)
  private val voucher = Regex("voucher|coupon|min\\.? spend|minimum spend", RegexOption.IGNORE_CASE)
  private val blocked = Regex("captcha|slide to verify|verify (that )?you are human|security verification|unusual traffic|verification (can't|can’t|cannot) be completed|please try again later", RegexOption.IGNORE_CASE)
  private val checkout = Regex("^(checkout|place order|pay now|confirm payment|payment details)$", RegexOption.IGNORE_CASE)
  val navigation = listOf(setOf("me"), setOf("my vouchers"), setOf("get more vouchers", "more vouchers", "voucher centre", "voucher center"))
  fun normal(text: String) = text.trim().replace(Regex("\\s+"), " ")
  fun barrier(labels: List<String>, hasPassword: Boolean): String? = when {
    hasPassword || labels.any { it.equals("log in", true) || it.equals("login", true) || it.equals("sign in", true) } -> "login_required"
    blocked.containsMatchIn(labels.joinToString(" ")) -> "verification_required"
    labels.any { checkout.matches(it) } -> "checkout_blocked"
    else -> null
  }
  fun terms(labels: List<String>): String = labels.filterNot { claim.matches(it) || owned.matches(it) || unavailable.containsMatchIn(it) }
    .distinct().joinToString(" | ")
  fun isVoucher(terms: String) = terms.length in 8..900 && benefit.containsMatchIn(terms) && voucher.containsMatchIn(terms)
  fun state(labels: List<String>): String = when {
    labels.any { unavailable.containsMatchIn(it) } -> "unavailable"
    labels.any { owned.matches(it) } -> "already_claimed"
    else -> "discovered"
  }
  // A matching, unique card and explicit owned label are both required after a claim.
  fun confirmation(key: String, cards: List<PhoneCard>): String? {
    val matching = cards.filter { it.key == key }
    if (matching.size != 1) return null
    return when (matching.single().state) {
      "already_claimed" -> "claimed"
      "unavailable" -> "unavailable"
      else -> null
    }
  }
}

data class PhoneCard(val key: String, val text: String, val state: String, val claimable: Boolean)

/** Per-run bounds and duplicate handling also apply when the UI reorders cards. */
class ClaimLedger(private val limit: Int = 5) {
  private val attempted = mutableSetOf<String>()
  val count get() = attempted.size
  fun next(cards: List<PhoneCard>): PhoneCard? = cards.firstOrNull { card ->
    card.claimable && card.state == "discovered" && card.key !in attempted && cards.count { it.key == card.key } == 1
  }
  fun reserve(key: String): Boolean = count < limit && attempted.add(key)
}
