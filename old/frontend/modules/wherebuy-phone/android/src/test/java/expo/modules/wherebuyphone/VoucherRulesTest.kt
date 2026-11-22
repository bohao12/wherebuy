package expo.modules.wherebuyphone

import org.junit.Assert.*
import org.junit.Test

class VoucherRulesTest {
  @Test fun ambiguousOrPreviouslyAttemptedCardsAreNeverRetried() {
    val ledger = ClaimLedger(1)
    val card = PhoneCard("a", "Voucher S$5 off min spend S$40", "discovered", true)
    assertNull(ledger.next(listOf(card, card)))
    assertEquals(card, ledger.next(listOf(card)))
    assertTrue(ledger.reserve("a"))
    assertNull(ledger.next(listOf(card)))
    assertFalse(ledger.reserve("a"))
    assertFalse(ledger.reserve("b"))
  }
  @Test fun onlyTheSameUniqueCardCanConfirmAClaim() {
    val owned = PhoneCard("a", "Voucher S$5", "already_claimed", false)
    assertEquals("claimed", VoucherRules.confirmation("a", listOf(owned)))
    assertNull(VoucherRules.confirmation("b", listOf(owned)))
    assertNull(VoucherRules.confirmation("a", listOf(owned, owned)))
    assertNull(VoucherRules.confirmation("a", listOf(owned.copy(state = "discovered"))))
  }
  @Test fun sensitiveScreensStopAndPurchaseControlsAreNeverClaims() {
    assertEquals("verification_required", VoucherRules.barrier(listOf("Verification can't be completed."), false))
    assertEquals("login_required", VoucherRules.barrier(emptyList(), true))
    assertEquals("checkout_blocked", VoucherRules.barrier(listOf("Place Order"), false))
    for (label in listOf("Buy now", "Redeem", "Collect coins", "Claim all", "Pay now")) assertFalse(VoucherRules.claim.matches(label))
    assertTrue(VoucherRules.claim.matches("Collect"))
  }
  @Test fun termsStayStableWhenOnlyTheClaimStatusChanges() {
    val before = VoucherRules.terms(listOf("Voucher S$5 off", "Min spend S$40", "Collect"))
    val after = VoucherRules.terms(listOf("Voucher S$5 off", "Min spend S$40", "Claimed"))
    assertEquals(before, after)
    assertTrue(VoucherRules.isVoucher(before))
    assertFalse(VoucherRules.isVoucher("Phone case S$5"))
    assertEquals("unavailable", VoucherRules.state(listOf("Fully claimed")))
  }
}
