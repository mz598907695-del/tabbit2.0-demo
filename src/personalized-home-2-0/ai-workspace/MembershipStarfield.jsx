// Star field preserved from the supplied offline membership preview.
import { useEffect, useRef } from 'react';
const s5 = ["195 224 255", "108 184 255", "255 164 104"], Ki = .14, Ji = 1.25, rD = .68, H7 = 2.4, nD = 7;
function uD(e) { let t = document.createElement("canvas"); t.width = t.height = 48; let a = t.getContext("2d"); if (!a)
    return t; let o = a.createRadialGradient(24, 24, 0, 24, 24, 24); return o.addColorStop(0, "#fff"), o.addColorStop(.13, "rgb(255 255 255 / 94%)"), o.addColorStop(.26, `rgb(${e} / 65%)`), o.addColorStop(.52, `rgb(${e} / 18%)`), o.addColorStop(1, `rgb(${e} / 0%)`), a.fillStyle = o, a.fillRect(0, 0, 48, 48), t; }
function B7(e) { let t = Math.random(); return { x: Math.random() - .5, y: Math.random() - .5, depth: e, speed: .4 + Math.random() * 1.35, size: 2.4 + Math.random() ** 2 * 6.5, tone: t < .1 ? 2 : t < .48 ? 1 : 0 }; }
export default function MembershipStarfield({ starBrightness: e, starCount: t, starSpeed: a, starTrail: o }) { let l = useRef(null); return useEffect(() => { let r = l.current, n = r?.parentElement, u = n?.parentElement?.style, s = r?.getContext?.("2d"); if (!r || !n || !u || !s)
    return; let i = window.matchMedia("(prefers-reduced-motion: reduce)"), c = window.matchMedia("(any-hover: hover)"), d = s5.map(uD), f = Array.from({ length: t }, () => B7(Ki + Math.random() * (Ji - Ki))), m = 0, N = 0, g = 0, T = 0, M = !1, p = c.matches && n.matches(":hover"), h = p ? H7 : 1; function L(A) { A.pointerType !== "touch" && (p = !0); } function D() { p = !1; } function y(A) { if (!s || !u)
    return; s.clearRect(0, 0, m, N); let j = Number(u.getPropertyValue("--membership-tilt-scale")) || 0, G = parseFloat(u.getPropertyValue("--membership-fixed-x") || u.getPropertyValue("--membership-rotate-x")) || 0, H = parseFloat(u.getPropertyValue("--membership-fixed-y") || u.getPropertyValue("--membership-rotate-y")) || 0, Z = i.matches ? 0 : j * nD, R = H * Z, Y = -G * Z, B = 32 + Math.max(Math.abs(R), Math.abs(Y)); for (let [se, z] of f.entries()) {
    z.depth -= A * (a / 100) * .21 * z.speed * h;
    let it = Math.min(1, (Ji - z.depth) / (Ji - Ki)), ct = rD / z.depth, Tt = it ** 1.45, Dt = z.x * m * ct + R * Tt, K = z.y * N * ct + Y * Tt, ie = m * .5 + Dt, $e = N * .49 + K;
    if (z.depth < Ki || ie < -B || ie > m + B || $e < -B || $e > N + B) {
        f[se] = B7(Ji);
        continue;
    }
    let C = .34 + it * .66, I = z.size * (.38 + it * 1.12), J = Math.hypot(Dt, K), Ae = Math.min(J, o * it ** 2 * z.speed);
    if (!i.matches && Ae > 1.6) {
        let xe = ie - Dt / J * Ae, _e = $e - K / J * Ae, et = s.createLinearGradient(xe, _e, ie, $e);
        et.addColorStop(0, `rgb(${s5[z.tone]} / 0%)`), et.addColorStop(1, `rgb(${s5[z.tone]} / 52%)`), s.globalAlpha = C, s.strokeStyle = et, s.lineWidth = Math.max(.5, I * .19), s.beginPath(), s.moveTo(xe, _e), s.lineTo(ie, $e), s.stroke();
    }
    s.globalAlpha = C, s.drawImage(d[z.tone], ie - I, $e - I, I * 2, I * 2);
} } function Q(A) { let j = g ? Math.min(.05, (A - g) / 1e3) : 0; h += ((p ? H7 : 1) - h) * (1 - Math.exp(-j * 9)), y(j), g = A, T = requestAnimationFrame(Q); } function x() { cancelAnimationFrame(T), g = 0, M && !i.matches ? T = requestAnimationFrame(Q) : y(0); } let O = new ResizeObserver(() => { m = r.clientWidth, N = r.clientHeight; let A = Math.min(devicePixelRatio || 1, 2); r.width = Math.round(m * A), r.height = Math.round(N * A), s.setTransform(A, 0, 0, A, 0, 0), y(0); }), v = new IntersectionObserver(([A]) => { M = A.isIntersecting, x(); }); return O.observe(r), v.observe(r), i.addEventListener("change", x), n.addEventListener("pointerenter", L), n.addEventListener("pointerleave", D), () => { cancelAnimationFrame(T), O.disconnect(), v.disconnect(), i.removeEventListener("change", x), n.removeEventListener("pointerenter", L), n.removeEventListener("pointerleave", D); }; }, [t, a, o]), <canvas ref={l} aria-hidden="true" className="mp-v" style={{ opacity: e / 100 }}/>; }
