import React, { useEffect, useRef } from 'react';

export default function Modal({ titleId, onClose, children, width = '32rem' }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    const viewport = window.visualViewport;
    const syncViewport = () => {
      element.style.setProperty('--modal-viewport-width', `${viewport.width}px`);
      element.style.setProperty('--modal-viewport-height', `${viewport.height}px`);
      element.dataset.compact = String(viewport.height < 240);
      element.style.left = `${viewport.offsetLeft + viewport.width / 2}px`;
      element.style.top = `${viewport.offsetTop + viewport.height / 2}px`;
    };
    const findScrollArea = (target) => {
      const area = target.closest?.('[data-modal-scroll]');
      return area && element.contains(area) ? area : null;
    };
    const canScroll = (area, delta) => delta < 0
      ? area.scrollTop > 0
      : delta > 0 && area.scrollTop + area.clientHeight < area.scrollHeight - 0.5;

    let touchY = null;
    const blockPageMovement = (event) => {
      const area = findScrollArea(event.target);
      if (event.type === 'touchstart') {
        touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
        return;
      }
      event.stopPropagation();
      if (event.type === 'touchmove' && event.touches.length === 1 && touchY !== null) {
        const y = event.touches[0].clientY;
        const delta = touchY - y;
        touchY = y;
        if (area && canScroll(area, delta)) return;
      }

      // Consume the wheel here so momentum at either edge cannot move the page.
      event.preventDefault();
      if (event.type !== 'wheel' || !area || event.ctrlKey || event.metaKey) return;
      const deltaMode = event.deltaMode;
      const textArea = event.target.closest?.('textarea');
      const target = textArea && canScroll(textArea, event.deltaY) ? textArea : area;
      const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? target.clientHeight : 1;
      target.scrollTop += event.deltaY * unit;
    };
    const events = ['wheel', 'touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'gestureend'];

    if (viewport) {
      syncViewport();
      viewport.addEventListener('resize', syncViewport);
      viewport.addEventListener('scroll', syncViewport);
    }
    element.showModal();
    events.forEach((type) =>
      document.addEventListener(type, blockPageMovement, { capture: true, passive: false }));
    return () => {
      events.forEach((type) => document.removeEventListener(type, blockPageMovement, true));
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="group/modal fixed inset-auto left-1/2 top-1/2 m-0 -translate-x-1/2 -translate-y-1/2 flex-col overflow-clip rounded-xl border border-[#555] bg-[#252525] p-0 text-white shadow-xl backdrop:bg-black/60 open:flex"
      style={{
        width: `min(${width}, calc(var(--modal-viewport-width, 100vw) - 1rem))`,
        maxHeight: 'calc(var(--modal-viewport-height, 100dvh) - 1rem)'
      }}
    >
      {children}
    </dialog>
  );
}
