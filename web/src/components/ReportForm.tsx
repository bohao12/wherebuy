'use client';

import { useEffect, useState } from 'react';
import { submitReport } from '@/app/actions';
import { useKeepValuesForm } from '@/lib/useKeepValuesForm';
import { shrinkImage } from '@/lib/shrinkImage';
import { parseProductLink } from '@/lib/links';
import { PLATFORMS } from '@/lib/platforms';
import type { PlatformId, Product } from '@/lib/types';

interface Props {
  /** Fixed product (on a product page), or a list to pick from. */
  product?: Product;
  products?: Product[];
  platforms: PlatformId[];
  /** Pre-filled values, e.g. from the calculator's "Share as a deal". */
  defaults?: { paid?: string; listed?: string; how?: string };
}

export function ReportForm({ product, products = [], platforms, defaults = {} }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const { state, pending, onSubmit } = useKeepValuesForm(async (prev, form) => {
    const file = form.get('proof');
    if (file instanceof File && file.size > 0) form.set('proof', await shrinkImage(file));
    return submitReport(prev, form);
  });
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  // Without a fixed product, the quickest path is pasting the link of what you bought.
  const [mode, setMode] = useState<'link' | 'pick'>(product ? 'pick' : 'link');
  const [link, setLink] = useState('');
  const parsed = link.trim() ? parseProductLink(link) : null;

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
      {product && <input type="hidden" name="productId" value={product.id} />}

      <div>
        <span className="label">Screenshot of the final price</span>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line p-3 hover:bg-surface-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
            <img src={preview} alt="Chosen screenshot" className="h-20 w-20 rounded-lg object-cover object-top" />
          ) : (
            <span aria-hidden className="grid h-20 w-20 place-items-center rounded-lg bg-surface-2 text-2xl">📷</span>
          )}
          <span className="text-sm text-ink-2">
            <span className="font-semibold text-ink">{preview ? 'Change screenshot' : 'Add checkout or order screenshot'}</span>
            <br />Required, so others can trust the price. Hide your name, phone and address first.
          </span>
          <input type="file" name="proof" accept="image/png,image/jpeg,image/webp" required className="sr-only"
            onChange={e => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
        </label>
      </div>

      {!product && mode === 'link' && (
        <>
          <div>
            <label className="label" htmlFor="r-link">Link to what you bought</label>
            <input id="r-link" name="link" value={link} onChange={e => setLink(e.target.value)} className="field" required
              placeholder="Paste from the app's Share button" inputMode="url" autoComplete="off" />
            <p className="mt-1 text-xs text-muted" aria-live="polite">
              {!link.trim() ? 'Shopee, Lazada, Amazon.sg, Taobao or Qoo10 product link.'
                : !parsed ? 'Not a product link we recognise yet.'
                : 'shortLink' in parsed ? 'That’s a share link. Open it, then copy the full address from the browser.'
                : `✓ ${PLATFORMS[parsed.platform].name} product ${parsed.externalId}`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="r-name">Product name</label>
              <input id="r-name" name="productName" className="field" maxLength={120} placeholder="Only needed if it's new here" />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="r-seller">Shop name</label>
              <input id="r-seller" name="sellerName" className="field" maxLength={60} placeholder="optional" />
            </div>
          </div>
          <button type="button" className="self-start text-sm font-semibold underline" onClick={() => setMode('pick')}>
            Or pick from listed products
          </button>
        </>
      )}

      {!product && mode === 'pick' && (
        <div>
          <label className="label" htmlFor="r-product">Product</label>
          <select id="r-product" name="productId" className="field" required defaultValue="">
            <option value="" disabled>Choose a product</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => setMode('link')}>
            Not listed? Paste its link instead
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {mode === 'pick' && (
          <div className="col-span-2 sm:col-span-1">
            <label className="label" htmlFor="r-platform">Where</label>
            <select id="r-platform" name="platform" className="field" defaultValue={platforms[0]}>
              {platforms.map(p => <option key={p} value={p}>{PLATFORMS[p].name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="r-paid">You paid (S$)</label>
          <input id="r-paid" name="paid" inputMode="decimal" placeholder="262.00" defaultValue={defaults.paid} className="field" required />
        </div>
        <div>
          <label className="label" htmlFor="r-listed">Listed price (S$)</label>
          <input id="r-listed" name="listed" inputMode="decimal" placeholder="optional" defaultValue={defaults.listed} className="field" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="r-how">How (vouchers, card, cashback…)</label>
        <textarea id="r-how" name="howNote" defaultValue={defaults.how} rows={2} maxLength={240} required className="field" placeholder="12% platform voucher + DBS card S$10 + cashback app" />
      </div>
      <div>
        <label className="label" htmlFor="r-nick">Nickname</label>
        <input id="r-nick" name="nickname" maxLength={30} className="field" placeholder="optional" autoComplete="nickname" />
      </div>
      {state.error && <p className="text-sm font-semibold text-bad" role="alert">{state.error}</p>}
      <button type="submit" className="btn self-start" disabled={pending}>{pending ? 'Posting…' : 'Post deal'}</button>
    </form>
  );
}
