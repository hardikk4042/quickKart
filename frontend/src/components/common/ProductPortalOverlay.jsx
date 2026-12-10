// src/components/common/ProductPortalOverlay.jsx
// Glowing white circle-out iris transition when opening a product

import useUiStore from '@store/uiStore';

export default function ProductPortalOverlay() {
  const portal = useUiStore((s) => s.portalTransition);
  if (!portal) return null;

  return (
    <div
      aria-hidden="true"
      style={{ '--px': `${portal.x}px`, '--py': `${portal.y}px` }}
      className={`fixed inset-0 z-[100] pointer-events-none transition-opacity duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
                  ${portal.phase === 'fade' ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* Glowing radial white circle expanding from click coordinates */}
      <div className="absolute inset-0 bg-white portal-circle-expand" />
      <div
        className="absolute w-32 h-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white portal-ring-pulse"
        style={{ left: `${portal.x}px`, top: `${portal.y}px` }}
      />
    </div>
  );
}
