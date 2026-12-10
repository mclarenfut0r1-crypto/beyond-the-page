type IdentifiableNote = { id: string | number; authorId: number };
export function peerNoteKey(note: IdentifiableNote): string {
  return JSON.stringify([note.authorId, String(note.id)]);
}
export function newestPeerNote<T extends IdentifiableNote>(
  previous: ReadonlySet<string>,
  notes: readonly T[],
  userId: number | undefined
): T | undefined {
  return [...notes]
    .reverse()
    .find(note => note.authorId !== userId && !previous.has(peerNoteKey(note)));
}
