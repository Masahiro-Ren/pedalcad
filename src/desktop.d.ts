type PedalFile = 'project' | 'component'
interface Window {
  desktop: {
    open(kind: PedalFile): Promise<{name: string, json: string} | null>
    projectChanged(opened: boolean): void
    save(kind: PedalFile | 'cables', data: string, name: string, overwrite?: boolean): Promise<string | null>
    library(): Promise<string[]>
    add(data: string): Promise<void>
    dirty(modified: boolean, message: string): void
  }
}
