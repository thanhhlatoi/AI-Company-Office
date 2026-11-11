/**
 * Ten hien thi cua kenh. Ten Chrome (vd "Hoa (riêng)") kho phan biet nen dua ten kenh YouTube va Gmail len truoc;
 * lenh gui di van dung ten Chrome vi app Profile YTB chi biet ten do.
 */
export type ChannelLabelInput = {
  name: string
  email?: string | null
  channelName?: string | null
  handle?: string | null
}

export const channelTitle = (c: ChannelLabelInput): string => c.channelName || c.email || c.name

export const channelSubtitle = (c: ChannelLabelInput): string =>
  [c.channelName ? c.email : null, `Chrome: ${c.name}`].filter(Boolean).join(' · ')

export const channelMatches = (c: ChannelLabelInput, needle: string): boolean => {
  const q = needle.trim().toLowerCase()
  return !q || [c.name, c.email, c.channelName, c.handle].some((v) => v?.toLowerCase().includes(q))
}
