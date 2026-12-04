import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { settingsStorage } from '../db/settings'
import { defaultModel, modelById } from '../models/manifest'
import type { VehicleType } from '../nlp'

type Settings = {
  vehicle: VehicleType
  activeModelId: string
  /** Glossary prompt on/off — the report's ablation switch. */
  boostWorkshopWords: boolean
  /** Opt-in: corrected clips go to the training queue. */
  saveCorrections: boolean
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      vehicle: 'bike',
      activeModelId: defaultModel.id,
      boostWorkshopWords: true,
      saveCorrections: true,
      set: (patch) => set(patch),
    }),
    {
      name: 'thalia-settings',
      storage: createJSONStorage(() => settingsStorage),
      // A model dropped from models.json (e.g. small60) would leave the app with no model; use the default.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Settings>
        return { ...current, ...p, activeModelId: modelById(p.activeModelId) ? p.activeModelId! : defaultModel.id }
      },
    },
  ),
)
