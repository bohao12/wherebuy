/** "5 mins ago", "3 hours ago", "in 2 days". */
export function relativeTime(iso: string, now: Date): string {
  const diff = now.getTime() - new Date(iso).getTime();
  const future = diff < 0;
  const mins = Math.round(Math.abs(diff) / 60_000);
  const say = (n: number, unit: string) => {
    const u = `${n} ${unit}${n === 1 ? '' : 's'}`;
    return future ? `in ${u}` : `${u} ago`;
  };
  if (mins < 2) return future ? 'in a minute' : 'just now';
  if (mins < 60) return say(mins, 'min');
  const hours = Math.round(mins / 60);
  if (hours < 24) return say(hours, 'hour');
  return say(Math.round(hours / 24), 'day');
}
