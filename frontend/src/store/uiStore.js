// src/store/uiStore.js
import { create } from 'zustand';

const useUiStore = create((set) => ({
  // Modals
  locationPickerOpen: false,
  setLocationPickerOpen: (v) => set({ locationPickerOpen: v }),

  searchOpen: false,
  setSearchOpen: (v) => set({ searchOpen: v }),

  // Mobile menu
  mobileMenuOpen: false,
  setMobileMenuOpen: (v) => set({ mobileMenuOpen: v }),

  // Global loading
  globalLoading: false,
  setGlobalLoading: (v) => set({ globalLoading: v }),

  // Mini "Goes well with" cart suggestion popup
  cartSuggestionTrigger: null,
  triggerCartSuggestion: (product) =>
    set({ cartSuggestionTrigger: { product, timestamp: Date.now() } }),
  clearCartSuggestion: () => set({ cartSuggestionTrigger: null }),

  // Glowing white circle-out product portal animation
  portalTransition: null,
  startPortal: (x, y) => set({ portalTransition: { x, y, phase: 'expand', id: Date.now() } }),
  fadePortal: () =>
    set((s) => (s.portalTransition ? { portalTransition: { ...s.portalTransition, phase: 'fade' } } : {})),
  clearPortal: () => set({ portalTransition: null }),
}));

export default useUiStore;
