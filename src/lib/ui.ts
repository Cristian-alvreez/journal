import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type SectionId = 'plan' | 'checklist' | 'session'

/** Preferencias de interfaz (no son datos del diario). */
interface UI {
  hideMoney: boolean
  sections: Record<SectionId, boolean>
  toggleHideMoney: () => void
  toggleSection: (id: SectionId) => void
  openSection: (id: SectionId) => void
}

export const useUI = create<UI>()(
  persist(
    (set) => ({
      hideMoney: false,
      sections: { plan: false, checklist: true, session: true },
      toggleHideMoney: () => set((s) => ({ hideMoney: !s.hideMoney })),
      toggleSection: (id) => set((s) => ({ sections: { ...s.sections, [id]: !s.sections[id] } })),
      openSection: (id) => set((s) => ({ sections: { ...s.sections, [id]: true } })),
    }),
    { name: 'journal:ui' },
  ),
)
