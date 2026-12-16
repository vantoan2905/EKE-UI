export type OcrSourceLocation = {
  start: number
  end: number
  page: number
  bbox: [number, number, number, number]
}

export function readSourceLocations(value: unknown, markdownLength: number, pages: number): OcrSourceLocation[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is OcrSourceLocation => {
    if (!entry || !Number.isInteger(entry.start) || !Number.isInteger(entry.end)
      || entry.start < 0 || entry.end <= entry.start || entry.end > markdownLength
      || !Number.isInteger(entry.page) || entry.page < 1 || entry.page > pages
      || !Array.isArray(entry.bbox) || entry.bbox.length !== 4) return false
    const [left, top, right, bottom] = entry.bbox
    return entry.bbox.every((point: unknown) => typeof point === 'number' && point >= 0 && point <= 1)
      && left < right && top < bottom
  }).sort((left, right) => left.start - right.start)
}

export function findSourceLocation(locations: OcrSourceLocation[], start: number, end: number) {
  let low = 0
  let high = locations.length - 1
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const location = locations[mid]
    if (start < location.start) high = mid - 1
    else if (start >= location.end) low = mid + 1
    else return end <= location.end ? location : undefined
  }
}
