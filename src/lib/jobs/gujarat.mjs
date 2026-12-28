export const portals = {
  OJAS: "https://ojas.gujarat.gov.in/AdvtList.aspx?type=lCxUjNjnTp8%3d",
  GPSC: "https://gpsc.gujarat.gov.in/RecruitmentOpen",
};

export function syncWindow(now) {
  const offset = 330 * 60000;
  const day = Math.floor((now + offset) / 86400000) * 86400000 - offset;
  const slots = [-6, 8, 13, 18, 32].map(hour => day + hour * 3600000);
  const index = slots.findIndex(time => time > now);
  return {start: slots[index-1], next: slots[index]};
}
