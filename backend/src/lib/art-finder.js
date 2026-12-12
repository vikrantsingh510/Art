export const ART_FINDER_MOOD_IDS = ['serene', 'vibrant', 'opulent', 'graphic'];
export const ART_FINDER_ROOM_IDS = [
  'Living room',
  'Dining room',
  'Bedroom',
  'Foyer',
  'Study',
  'Pooja room',
];

export function uniqueMoodTags(tags) {
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (ART_FINDER_MOOD_IDS.includes(tag)) {
      seen.add(tag);
    }
  }
  return ART_FINDER_MOOD_IDS.filter((id) => seen.has(id));
}

export function uniqueRoomTags(tags) {
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (ART_FINDER_ROOM_IDS.includes(tag)) {
      seen.add(tag);
    }
  }
  return ART_FINDER_ROOM_IDS.filter((id) => seen.has(id));
}

export default {
  ART_FINDER_MOOD_IDS,
  ART_FINDER_ROOM_IDS,
  uniqueMoodTags,
  uniqueRoomTags,
};
