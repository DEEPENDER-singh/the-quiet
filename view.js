// the size of the play area. On a phone held upright the whole page is turned on its side, so the game is always wide.
export const vp = { w: innerWidth, h: innerHeight, rot: false, phone: matchMedia('(pointer: coarse)').matches };
export function fit() {
  const b = document.body, W = innerWidth, H = innerHeight; vp.rot = vp.phone && H > W; vp.w = vp.rot ? H : W; vp.h = vp.rot ? W : H;
  b.style.cssText = vp.rot ? `position:fixed;left:0;top:0;width:${H}px;height:${W}px;transform-origin:0 0;transform:translateX(${W}px) rotate(90deg)` : '';
  document.documentElement.style.setProperty('--vw', vp.w / 100 + 'px'); document.documentElement.style.setProperty('--vh', vp.h / 100 + 'px');
  b.classList.toggle('touch', vp.phone); b.classList.toggle('narrow', vp.w <= 600); b.classList.toggle('short', vp.h <= 480);
}
// a finger's place in the turned page
export const pt = e => vp.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
// real full screen and a real sideways lock where the browser allows it
export async function wide() { if (!vp.phone || document.fullscreenElement) return; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { } }
