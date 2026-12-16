const ACTIVITY_PREFIX = 'pcosQuest:'
const XP_PER_ACTIVITY = 10

export function getBloomverseActivityIds(stored: string[]) {
  return [...new Set(stored.filter((value) => value.startsWith(ACTIVITY_PREFIX)).map((value) => value.slice(ACTIVITY_PREFIX.length)))]
}

export function addBloomverseActivity(stored: string[], activityId: string) {
  const recordId = activityId.startsWith(ACTIVITY_PREFIX) ? activityId : `${ACTIVITY_PREFIX}${activityId}`
  return stored.includes(recordId) ? stored : [...stored, recordId]
}

export function getBloomverseXp(activityIds: string[]) {
  return new Set(activityIds).size * XP_PER_ACTIVITY
}
