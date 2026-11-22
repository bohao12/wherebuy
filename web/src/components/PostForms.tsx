'use client';

import { useState } from 'react';
import { useKeepValuesForm } from '@/lib/useKeepValuesForm';
import { submitListing, submitVoucher, type FormState } from '@/app/actions';
import { parseProductLink } from '@/lib/links';
import { CARDS, PLATFORMS, PLATFORM_IDS, SLOT_LABEL } from '@/lib/platforms';
import type { Product, StackSlot } from '@/lib/types';

function ErrorLine({ state }: { state: FormState }) {
  return state.error ? <p className="text-sm font-semibold text-bad" role="alert">{state.error}</p> : null;
}

export function ListingForm({ products, defaultLink = '', defaultProductId = '' }: {
  products: Product[]; defaultLink?: string; defaultProductId?: string;
}) {
  const { state, pending, onSubmit } = useKeepValuesForm(submitListing);
  const [link, setLink] = useState(defaultLink);
  const [productId, setProductId] = useState(defaultProductId);
  const parsed = link.trim() ? parseProductLink(link) : null;

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
      <div>
        <label className="label" htmlFor="l-link">Product link</label>
        <input id="l-link" name="link" value={link} onChange={e => setLink(e.target.value)} className="field" required
          placeholder="https://shopee.sg/…-i.123.456" inputMode="url" autoComplete="off" />
        <p className="mt-1 text-xs text-muted" aria-live="polite">
          {!link.trim() ? 'Shopee, Lazada, Amazon.sg, Taobao or Qoo10. Copy it from the app’s Share button or the browser.'
            : !parsed ? 'Not a product link we recognise yet.'
            : 'shortLink' in parsed ? `${PLATFORMS[parsed.platform].name} share link: open it and copy the full address instead.`
            : `✓ ${PLATFORMS[parsed.platform].name} product ${parsed.externalId}`}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="l-product">Which product is it?</label>
        <select id="l-product" name="productId" className="field" value={productId} onChange={e => setProductId(e.target.value)}>
          <option value="">A new product (not listed yet)</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {!productId && (
        <div>
          <label className="label" htmlFor="l-name">Product name</label>
          <input id="l-name" name="productName" className="field" maxLength={120} placeholder="Brand, model, size" />
        </div>
      )}
      {productId && <input type="hidden" name="productName" value="" />}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label" htmlFor="l-seller">Shop name</label>
          <input id="l-seller" name="sellerName" className="field" maxLength={60} required />
        </div>
        <div>
          <label className="label" htmlFor="l-price">Price (S$)</label>
          <input id="l-price" name="price" inputMode="decimal" className="field" required placeholder="299.00" />
        </div>
        <div>
          <label className="label" htmlFor="l-ship">Shipping (S$)</label>
          <input id="l-ship" name="shipping" inputMode="decimal" className="field" placeholder="0" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isMall" className="h-4 w-4" /> Official store (Shopee Mall / LazMall)
      </label>
      <ErrorLine state={state} />
      <button type="submit" className="btn self-start" disabled={pending}>{pending ? 'Adding…' : 'Add store price'}</button>
    </form>
  );
}

export function VoucherForm() {
  const { state, pending, onSubmit } = useKeepValuesForm(submitVoucher);
  const [slot, setSlot] = useState<StackSlot>('platform');
  const [kind, setKind] = useState<'fixed' | 'percent'>('fixed');
  const [platform, setPlatform] = useState<string>('shopee');

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="v-platform">Platform</label>
          <select id="v-platform" name="platform" className="field" value={platform} onChange={e => setPlatform(e.target.value)}>
            {PLATFORM_IDS.map(p => <option key={p} value={p}>{PLATFORMS[p].name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="v-slot">Type</label>
          <select id="v-slot" name="slot" className="field" value={slot} onChange={e => setSlot(e.target.value as StackSlot)}>
            {(Object.keys(SLOT_LABEL) as StackSlot[]).map(s => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="v-title">Name on the voucher</label>
        <input id="v-title" name="title" className="field" maxLength={80} required placeholder="Payday S$8 off" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="v-kind">Discount</label>
          <select id="v-kind" name="kind" className="field" value={kind} onChange={e => setKind(e.target.value as 'fixed' | 'percent')}>
            <option value="fixed">S$ off</option>
            <option value="percent">% off</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="v-value">{kind === 'percent' ? 'Percent' : 'Amount (S$)'}</label>
          <input id="v-value" name="value" inputMode="decimal" className="field" required placeholder={kind === 'percent' ? '12' : '8'} />
        </div>
        {kind === 'percent' && (
          <div>
            <label className="label" htmlFor="v-cap">Capped at (S$)</label>
            <input id="v-cap" name="cap" inputMode="decimal" className="field" placeholder="optional" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="v-min">Min. spend (S$)</label>
          <input id="v-min" name="minSpend" inputMode="decimal" className="field" placeholder="0" />
        </div>
        <div>
          <label className="label" htmlFor="v-end">Ends on</label>
          <input id="v-end" name="endsOn" type="date" className="field" />
        </div>
      </div>
      {slot === 'payment' && (
        <div>
          <label className="label" htmlFor="v-card">Card or wallet</label>
          <select id="v-card" name="cardId" className="field" required defaultValue="">
            <option value="" disabled>Choose</option>
            {CARDS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <legend className="label">Conditions</legend>
        <label className="flex items-center gap-2"><input type="checkbox" name="mallOnly" className="h-4 w-4" /> Mall stores only</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="newUserOnly" className="h-4 w-4" /> New users only</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="resetsDaily" className="h-4 w-4" /> Claimable every day</label>
      </fieldset>
      <div>
        <label className="label" htmlFor="v-steps">Where to find it</label>
        <input id="v-steps" name="claimSteps" className="field" maxLength={240} required defaultValue="" placeholder={PLATFORMS[platform as keyof typeof PLATFORMS]?.voucherHint} />
      </div>
      <div>
        <label className="label" htmlFor="v-url">Link to the voucher page (optional)</label>
        <input id="v-url" name="claimUrl" className="field" inputMode="url" placeholder={PLATFORMS[platform as keyof typeof PLATFORMS]?.home} />
      </div>
      <ErrorLine state={state} />
      <button type="submit" className="btn self-start" disabled={pending}>{pending ? 'Sharing…' : 'Share voucher'}</button>
    </form>
  );
}
