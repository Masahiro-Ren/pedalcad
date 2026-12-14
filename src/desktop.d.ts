type PedalFile = 'project' | 'component'
interface Window {
  desktop: {
    open(kind: PedalFile): Promise<{name: string, json: string} | null>
    save(kind: PedalFile, data: string, name: string): Promise<string | null>
    library(): Promise<string[]>
    add(data: string): Promise<void>
    dirty(modified: boolean, message: string): void
  }
}
