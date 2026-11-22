import { createHash, randomUUID } from 'node:crypto';
import type { Page } from 'playwright';
import { parseVoucher, type VoucherObservation } from '../models/voucher';
import type { SingaporePlatform } from '../platforms';

const claimLabel = /^(?:claim|collect)(?: now| voucher)?$/i;
const ownedLabel = /^(?:claimed|collected|saved|already claimed|already collected)$/i;
export interface VoucherCard {
  token: string;
  voucher: VoucherObservation;
  label: string;
  claimable: boolean;
  owned: boolean;
  unavailable: boolean;
  failed: boolean;
  evidence: string;
}

export async function observeVouchers(page: Page, platform: SingaporePlatform, sourceUrl: string,
  selectors: string[], demo = false): Promise<VoucherCard[]> {
  const raw = await page.evaluate(({ selector, nonce }) => {
    const candidates = new Set<HTMLElement>(document.querySelectorAll<HTMLElement>(selector));
    for (const button of document.querySelectorAll<HTMLElement>('button, [role="button"]')) {
      if (!/^(?:claim|collect)(?: now| voucher)?$/i.test(button.getAttribute('aria-label') || button.innerText.trim())) continue;
      let parent = button.parentElement;
      for (let depth = 0; parent && depth < 4; depth++, parent = parent.parentElement) {
        if (/\$\s*\d|\d\s*%|shipping/i.test(parent.innerText) && parent.innerText.length < 1200) { candidates.add(parent); break; }
      }
    }
    const cards = [...candidates].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' &&
      el.innerText.length < 1200 && /\$\s*\d|\d\s*%|shipping/i.test(el.innerText));
    const withControls = cards.filter(el => el.querySelector('button, [role="button"]'));
    return cards.filter(el => {
      const hasControls = withControls.includes(el);
      if (!hasControls && withControls.some(parent => parent.contains(el))) return false;
      return !cards.some(other => other !== el && el.contains(other) && (!hasControls || withControls.includes(other)));
    }).slice(0, 100).map((el, index) => {
      const token = `${nonce}-${index}`;
      el.setAttribute('data-wherebuy-card', token);
      const controls = [...el.querySelectorAll<HTMLElement>('button, [role="button"]')]
        .filter(button => button.getClientRects().length && getComputedStyle(button).visibility !== 'hidden');
      const labels = controls.map(button => (button.getAttribute('aria-label') || button.innerText).trim());
      let terms = el.innerText;
      for (const button of controls) if (button.innerText.trim()) terms = terms.split(button.innerText).join(' ');
      // Status messages are evidence, not part of the stable voucher identity.
      for (const status of el.querySelectorAll<HTMLElement>('[role="status"], [role="alert"]')) {
        if (status.innerText) terms = terms.split(status.innerText).join(' ');
      }
      const claimControls = controls.filter((button, i) => /^(?:claim|collect)(?: now| voucher)?$/i.test(labels[i]));
      return { token, raw: el.innerText.replace(/\s+/g, ' ').trim(), terms: terms.replace(/\s+/g, ' ').trim(),
        providerId: el.getAttribute('data-voucher-id') || undefined, labels,
        claimable: claimControls.length === 1 && !claimControls[0].hasAttribute('disabled') && claimControls[0].getAttribute('aria-disabled') !== 'true',
        label: claimControls.length === 1 ? (claimControls[0].getAttribute('aria-label') || claimControls[0].innerText).trim() : labels.join(' / ') };
    });
  }, { selector: selectors.join(','), nonce: randomUUID() });
  return raw.flatMap(card => {
    const voucher = parseVoucher(`Voucher ${card.terms}`, platform, sourceUrl, demo ? 'demo' : 'web_dom');
    if (!voucher) return [];
    voucher.description = card.terms;
    voucher.rawText = card.raw;
    voucher.platformVoucherId = card.providerId;
    voucher.fingerprint = createHash('sha256').update(`${platform}|${demo ? 'demo' : 'web'}|${sourceUrl}|${card.providerId || card.terms.toLowerCase()}`).digest('hex');
    const unavailable = /\b(expired|fully claimed|fully redeemed|sold out|quota reached|not eligible)\b/i.test(card.raw);
    return [{ token: card.token, voucher, label: card.label, claimable: card.claimable,
      owned: !unavailable && card.labels.some(label => ownedLabel.test(label)), unavailable,
      failed: /\b(claim failed|unable to claim|collection failed)\b/i.test(card.raw), evidence: card.raw.slice(0, 1200) }];
  });
}

export interface AgentOptions {
  platform: SingaporePlatform; sourceUrl: string; selectors: string[]; demo: boolean;
  signal: AbortSignal; maxActions: number; autoClaim: boolean;
  onVoucher: (voucher: VoucherObservation) => void;
  onLog: (message: string) => void;
  checkBarrier: () => Promise<string | undefined>;
}

/** One instance per task. A voucher is never clicked twice, even after a rerender. */
export class VoucherAgent {
  actions = 0;
  private attempted = new Set<string>();
  private latest = new Map<string, VoucherObservation>();
  private openedPanels = new Set<string>();

  async scan(page: Page, options: AgentOptions): Promise<'action_limit' | 'claim_uncertain' | string | undefined> {
    while (true) {
      options.signal.throwIfAborted();
      const barrier = await options.checkBarrier();
      if (barrier) return barrier;
      const cards = await observeVouchers(page, options.platform, options.sourceUrl, options.selectors, options.demo);
      for (const card of cards) {
        const key = card.voucher.fingerprint!;
        if (!this.latest.has(key)) {
          const voucher = { ...card.voucher,
            status: card.unavailable ? 'unavailable' as const : card.owned ? 'already_claimed' as const : 'discovered' as const };
          if (card.owned || card.unavailable) voucher.claimEvidence = { result: voucher.status!, observedAt: new Date().toISOString(),
            afterLabel: card.label, detail: card.evidence };
          this.latest.set(key, voucher);
          options.onVoucher(voucher);
        }
      }
      if (!options.autoClaim) return;
      // Identical identities are ambiguous: do not pick one arbitrarily.
      const next = cards.find(card => card.claimable && !card.owned && !card.unavailable && !card.failed &&
        !this.attempted.has(card.voucher.fingerprint!) && cards.filter(other => other.voucher.fingerprint === card.voucher.fingerprint).length === 1);
      if (!next) return;
      if (this.actions >= options.maxActions) return 'action_limit';
      options.signal.throwIfAborted();
      const key = next.voucher.fingerprint!;
      this.attempted.add(key);
      this.actions++;
      options.onLog(`Action ${this.actions}: claim ${next.voucher.value}; verify the same card afterward.`);
      options.onVoucher({ ...next.voucher, status: 'claiming' });
      let result: VoucherObservation = { ...next.voucher, status: 'claim_unknown' };
      let afterLabel = '';
      let detail = 'No matching, explicit claim confirmation appeared. No retry was attempted.';
      let blocked: string | undefined;
      try {
        // The selector belongs to the freshly observed node; detached/replaced nodes time out.
        const card = page.locator(`[data-wherebuy-card="${next.token}"]`);
        const button = card.getByRole('button', { name: claimLabel });
        if (await button.count() !== 1) throw new Error('Claim control became ambiguous.');
        await button.click({ timeout: 2000 });
        for (let attempt = 0; attempt < 12; attempt++) {
          options.signal.throwIfAborted();
          blocked = await options.checkBarrier();
          if (blocked) { detail = `Stopped at ${blocked}. Claim outcome is unconfirmed.`; break; }
          if (!options.demo && page.url() !== options.sourceUrl) { detail = 'Claim navigated away; outcome is unconfirmed.'; break; }
          const refreshed = await observeVouchers(page, options.platform, options.sourceUrl, options.selectors, options.demo);
          const matches = refreshed.filter(card => card.voucher.fingerprint === key);
          if (matches.length === 1) {
            const current = matches[0];
            afterLabel = current.label;
            if (current.owned || current.unavailable || current.failed) {
              result.status = current.owned ? 'claimed' : current.unavailable ? 'unavailable' : 'claim_failed';
              detail = current.evidence;
              break;
            }
          }
          await page.waitForTimeout(250);
        }
      } catch (error) {
        options.signal.throwIfAborted();
        detail = `Action could not be verified: ${(error as Error).message.split('\n')[0]}`;
      }
      options.signal.throwIfAborted();
      result.claimEvidence = { result: result.status!, observedAt: new Date().toISOString(), beforeLabel: next.label, afterLabel, detail };
      this.latest.set(key, result);
      options.onVoucher(result);
      options.onLog(`Verification: ${result.status}.`);
      if (blocked) return blocked;
      if (result.status === 'claim_unknown') return 'claim_uncertain';
      // Start again from observation, never from coordinates or a cached button list.
    }
  }

  async openVoucherPanel(page: Page, sourceUrl: string, signal: AbortSignal, maxActions: number): Promise<boolean> {
    const panels = page.getByRole('button', { name: /^(?:shop vouchers?|view (?:all )?vouchers?|more vouchers?|vouchers)$/i });
    for (let i = 0; i < Math.min(await panels.count(), 5); i++) {
      signal.throwIfAborted();
      const panel = panels.nth(i);
      if (!await panel.isVisible() || !await panel.isEnabled()) continue;
      const name = (await panel.innerText()).trim();
      const key = `${sourceUrl}|${name}`;
      if (!name || this.openedPanels.has(key) || this.actions >= maxActions) continue;
      this.openedPanels.add(key);
      this.actions++;
      await panel.click({ timeout: 2000 });
      await page.waitForTimeout(300);
      return true;
    }
    return false;
  }
}
