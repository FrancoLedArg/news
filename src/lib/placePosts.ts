/** How many posts the first page of Home or a category shows: the cover, up to 11 on the wall, 10 in the archive. */
export const firstPageSize = 22

// The wall sizes round 3 planned (#66), biggest first; each fills every row. 1 and 2 fill theirs too.
const wallSizes = [11, 7, 3, 2, 1]

/**
 * Where each post of a list's first page goes, by date alone (#68): the newest is the cover, the next ones fill
 * "Lo último" in the biggest planned shape they can, and the rest go to "Del archivo". Posts come newest first.
 */
export function placePosts<T>(posts: T[]) {
  const [cover, ...rest] = posts
  const wallSize = wallSizes.find((size) => size <= rest.length) ?? 0
  return { cover, wall: rest.slice(0, wallSize), archive: rest.slice(wallSize, wallSize + 10) }
}
