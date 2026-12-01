import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle, X } from 'lucide-react';

export default function GraphToast({ notice, onDismiss }) {
  useEffect(() => {
    if (notice.kind === 'error') return;
    const timeout = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, onDismiss]);

  const isError = notice.kind === 'error';
  const Icon = isError ? AlertCircle : CheckCircle;

  return (
    <div className="absolute bottom-14 right-3 z-[3000] flex w-[min(24rem,calc(100%-1.5rem))] items-start gap-3 rounded-xl border border-[#505050] bg-[#252525] p-3 text-white shadow-xl sm:right-4">
      <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${isError ? 'text-amber-300' : 'text-emerald-300'}`} />
      <div role={isError ? 'alert' : 'status'} className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{notice.title}</p>
        {notice.detail && <p className="mt-0.5 break-words text-xs leading-relaxed text-[#ddd]">{notice.detail}</p>}
      </div>
      <button type="button" aria-label="通知を閉じる" onClick={onDismiss}
        className="shrink-0 rounded p-1 text-[#bbb] hover:bg-[#444] hover:text-white focus-visible:outline focus-visible:outline-blue-400">
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
