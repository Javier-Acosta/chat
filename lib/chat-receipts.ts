// PocketBase dates are UTC but use a space instead of an ISO separator.
export function messageTime(value: string) {
  return Date.parse(value.includes("T") ? value : value.replace(" ", "T").replace(/Z?$/, "Z"));
}

export function wasRead(created: string, readAt: string) {
  return Boolean(readAt) && messageTime(created) <= messageTime(readAt);
}
