import { create } from 'zustand'
import { sundaySet } from './demo.mjs'
import { edit, initial, redo, undo, type Project, type History } from './editor.ts'

type State = {
  history: History
  saved: Project | null
  commit: (p: Project) => void
  reset: (p: Project, recovered?: boolean) => void
  markSaved: (p: Project) => void
  step: (command: 'undo' | 'redo') => void
}
const demo: Project = { ...sundaySet(), name: 'Sunday Set' }
export const useProject = create<State>(set => ({
  history: initial(demo), saved: demo,
  commit: p => set(s => ({history: edit(s.history,p)})),
  reset: (p,recovered) => set({history:initial(p), saved:recovered ? null : p}),
  markSaved: saved => set({saved}),
  step: command => set(s => ({history: (command === 'undo' ? undo : redo)(s.history)}))
}))
