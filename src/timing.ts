// Clip at the next SOURCE segment, even if it is hidden or empty.
// An older caption must never reappear after an overlapping, shorter segment ends.
export const captionAt = <T extends {start: number; end: number; text: string}>(
  segments: T[], seconds: number, duration: number, hidden: ReadonlySet<number>,
): {segment: T; index: number; end: number} | null => {
  let index = -1;
  for (let i = 0; i < segments.length && segments[i].start <= seconds; i++) index = i;
  if (index < 0 || seconds >= duration || hidden.has(index)) return null;
  const segment = segments[index];
  const end = Math.min(segment.end, segments[index + 1]?.start ?? duration, duration);
  return seconds < end && segment.text.trim() ? {segment, index, end} : null;
};
