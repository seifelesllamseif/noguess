export type Box = { x: number; y: number; w: number; h: number }
/** What hangs under a version and at its side belongs to it, and keeps the others away. */
type Size = { w: number; h: number; below?: number; beside?: number }

export const ACROSS = 96
const DOWN = 24

/** Where each version stands: what grew out of one is at its right, the first in line with it and the others below that. */
export function place(versions: { id: number; parent: number | null }[], size: (id: number) => Size): Map<number, Box> {
  const from = Map.groupBy(versions, (v) => v.parent), boxes = new Map<number, Box>()
  /** How far a version and all that grew out of it reach above and below its middle. */
  const reach = (id: number): [up: number, down: number] => {
    const { h, below = 0 } = size(id), [first, ...rest] = (from.get(id) ?? []).map((v) => reach(v.id))
    const [up, down] = first ?? [0, 0]
    return [Math.max(up, h / 2), Math.max(down + rest.reduce((sum, [u, d]) => sum + DOWN + u + d, 0), h / 2 + below)]
  }
  const put = (id: number, x: number, middle: number) => {
    const { w, h, beside = 0 } = size(id)
    boxes.set(id, { x, y: middle - h / 2, w, h })
    let end = 0
    for (const [i, v] of (from.get(id) ?? []).entries()) {
      const [up, down] = reach(v.id), at = i ? end + DOWN + up : middle
      put(v.id, x + w + beside + ACROSS, at)
      end = at + down
    }
  }
  for (const v of from.get(null) ?? []) put(v.id, 0, 0)
  return boxes
}
