// Friends' handles are masked on the page unless WRAPPED_SHOW_NAMES=1.
export function displayName(name: string) {
  if (process.env.WRAPPED_SHOW_NAMES === "1" || name.length < 3) return name;
  return name[0] + "•".repeat(Math.min(name.length - 2, 5)) + name[name.length - 1];
}
