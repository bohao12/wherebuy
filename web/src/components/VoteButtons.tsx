'use client';

import { useTransition } from 'react';
import { markReportHelpful, voteVoucher } from '@/app/actions';

export function HelpfulButton({ reportId, count }: { reportId: string; count: number }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="chip hover:bg-line disabled:opacity-50" disabled={pending} onClick={() => start(() => markReportHelpful(reportId))}>
      👍 Helpful{count ? ` · ${count}` : ''}
    </button>
  );
}

export function VoucherVotes({ voucherId, works, expired }: { voucherId: string; works: number; expired: number }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-1.5" aria-label="Does this voucher still work?">
      <button type="button" className="chip hover:bg-line disabled:opacity-50" disabled={pending} onClick={() => start(() => voteVoucher(voucherId, 'works'))}>
        ✓ Works{works ? ` · ${works}` : ''}
      </button>
      <button type="button" className="chip hover:bg-line disabled:opacity-50" disabled={pending} onClick={() => start(() => voteVoucher(voucherId, 'expired'))}>
        ✕ Expired{expired ? ` · ${expired}` : ''}
      </button>
    </div>
  );
}
