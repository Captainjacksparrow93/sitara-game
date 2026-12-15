/** Phone user-agents. Tablets and large touch panels are allowed; phones are not. */
export const PHONE_UA = /iPhone|iPod|Android.+Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile|Mobile Safari/i;

/** True on a phone: phone user-agent, or a small touch-only screen (catches "desktop mode" browsers). */
export function isPhone() {
  if (typeof window === "undefined") return false;
  if (PHONE_UA.test(navigator.userAgent)) return true;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches && !window.matchMedia?.("(any-pointer: fine)").matches;
  const shortSide = Math.min(window.screen.width, window.screen.height);
  return !!coarse && shortSide < 600;
}
