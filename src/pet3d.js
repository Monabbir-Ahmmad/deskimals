/* Draws the pet as one solid 3D shape on the graphics card.
   The skeleton becomes a set of rounded cones that melt into each other. For every pixel the shader finds the
   first surface it meets, so whatever is in front simply hides what is behind. Colours are painted on that surface. */
(() => {
'use strict';
const { TAU, clamp, lerp, smooth, SP, CP } = Rig, { frame, at, mix3, curve, layer, TAIL_N } = Rig.core, draw2d = Rig.drawPanda;
const TAIL = 16, NP = 25 + TAIL, CORE = 13, LEG0 = 13, TAIL0 = 25;        // slots: body, neck, ears, curl | 4 legs of 3 | tail pieces
const cam = w => [w[0], w[1] * CP - w[2] * SP, w[1] * SP + w[2] * CP];   // x right, y up the screen, z towards the viewer

const FRAG = `#version 300 es
precision highp float; precision highp int;
#define NP ${NP}
#define CORE ${CORE}
#define LEG0 ${LEG0}
#define TAIL0 ${TAIL0}
#define PI 3.14159265
uniform vec4 A[NP], B[NP], C[NP], D[NP]; uniform float KK[NP]; uniform int COUNT;    // A, B: both ends and their radius | C, D: numbers that stay the same for a whole picture | COUNT: how many pieces
uniform vec3 HC, HF, HU, HS, HR, MC, MR, NC, NR;                      // head, muzzle, nose: centre, axes, radii
uniform vec3 FT[4]; uniform vec4 LEG[4];                              // paws; sock size, raised, - , -
uniform vec3 PF, PU, PS, EN[2], EW[2];                               // paw axes, ear front and side directions
uniform vec3 HIP, SPN, DOR, SID; uniform float SLEN;                  // spine
uniform vec4 EYE, FACE, LOOK;                                         // az el a b | open happy dizzy mouth | gx gy pupil time
uniform vec3 cFur, cDeep, cMark, cPaw, cCream, cTan, cEye, cIris, cMouth, cTongue, cPad, cNose, cBelly, cOut, cLid, cEar, cBack, cTip;
uniform vec4 PA[12], PB[12], MORE; uniform vec3 SADDLE; uniform float BIB, EARTOP; uniform int PN, SPOTS, RINGS;   // markings on the head: where and how big | turned, colour. dogs: coloured eyes, snout, ear tips, floppy | how far up a rounded ear the lining goes | saddle (birds: width of a pale collar, coloured head) | pale chest | number of spots
uniform vec4 BEL; uniform float TIP, TLEN; uniform int PANDA;   // PANDA: 0 cat, 1 red panda, 2 bird, 3 dog or fox   // tail: where the tip colour starts (0..9), length of one ninth
uniform vec2 ORG; uniform vec3 VIEW;                                  // origin in pixels | pixels per unit, z range
uniform ivec3 LOOPS;                                                   // 90 steps, 2 paint passes, 4 legs: sent in so loops are not unrolled
out vec4 frag;
const float RIM = .085;
// Which pieces are near this pixel, one bit each. Only those are looked at, picked out bit by bit.
uint near1 = 0u, near2 = 0u, nBody = 0u, nLegs = 0u, nTail = 0u; bool onM, onH;

int first(uint m) { return int(floatBitsToUint(float(m & (~m + 1u))) >> 23) - 127; }   // number of the lowest bit that is set
float cone(vec3 p, int i) {
  vec4 c = C[i], e = D[i]; vec3 pa = p - A[i].xyz; float y = dot(pa, e.xyz), z = y - c.x; vec3 q = pa * c.x - e.xyz * y; float x2 = dot(q, q), y2 = y * y * c.x, z2 = z * z * c.x, k = e.w * x2;
  if (sign(z) * c.z * z2 > k) return sqrt(x2 + z2) * c.w - B[i].w;
  if (sign(y) * c.z * y2 < k) return sqrt(x2 + y2) * c.w - A[i].w;
  return (sqrt(x2 * c.z * c.w) + y * c.y) * c.w - A[i].w;
}
float egg(vec3 p, vec3 c, vec3 r) { vec3 d = p - c, q = vec3(dot(d, HF), dot(d, HU), dot(d, HS)); float k0 = length(q / r), k1 = length(q / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-4); }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float map(vec3 p) {
  float c = onH ? egg(p, HC, HR) : 1e3;
  for (uint m = nBody; m != 0u; m &= m - 1u) { int i = first(m); c = melt(c, cone(p, i), KK[i]); }
  if (onM) { c = melt(c, egg(p, MC, MR), .05); c = min(c, egg(p, NC, NR)); }
  float d = c;
  if (nLegs != 0u) for (int l = 0; l < LOOPS.z; l++) { uint m = nLegs >> uint(l * 3) & 7u; if (m == 0u) continue; int o = LEG0 + l * 3; float e = 1e3; for (; m != 0u; m &= m - 1u) e = melt(e, cone(p, o + first(m)), .06); d = min(d, melt(c, e, KK[o])); }
  float t = 1e3; for (uint m = nTail; m != 0u; m &= m - 1u) { int i = TAIL0 + first(m); float e = cone(p, i); t = min(t, e); d = min(d, melt(c, e, KK[i])); }
  return min(d, t);
}

/* ---- painting ---- */
int seen;                          // which part the last paint() call landed on
float px;                                                            // one pixel, in units
float edge(float d) { return clamp(.5 - d / (px * 1.25), 0., 1.); }     // 1 inside, 0 outside, soft over a pixel
vec2 onto(vec3 q, float az, float el) {                               // angles around a spot on the head
  float ca = cos(az), sa = sin(az), ce = cos(el), se = sin(el); vec3 q0 = vec3(ce * ca, se, ce * sa); vec2 t = vec2(dot(q, vec3(-sa, 0., ca)), dot(q, vec3(-se * ca, ce, -se * sa)));
  float s = length(t); return s > 1e-5 ? t * (atan(s, dot(q, q0)) / s) : t;
}
float oval(vec2 p, vec2 r) { return (length(p / r) - 1.) * min(r.x, r.y); }
float dash(vec2 p, vec2 a, vec2 b, float w) { vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - w * (1. - .5 * h); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c + p.y * s, p.y * c - p.x * s); }

vec3 face(vec3 p, vec3 col) {
  vec3 d = p - HC, q = normalize(vec3(dot(d, HF), dot(d, HU), dot(d, HS)) / HR), nn = normalize(HF * q.x / HR.x + HU * q.y / HR.y + HS * q.z / HR.z); float R = HR.y * clamp(nn.z * 1.1, .22, 1.);
  if (PANDA == 1) {
    for (float s = -1.; s < 2.; s += 2.) { col = mix(col, cCream, edge(oval(turned(onto(q, s * .98, -.22), s * -.25), vec2(.36, .33)) * R)); col = mix(col, cCream, edge(oval(turned(onto(q, s * .40, .44), s * -.35), vec2(.19, .115)) * R)); }
    col = mix(col, cCream, edge(oval(onto(q, 0., -.52), vec2(.44, .26)) * R));
  } else if (PANDA > 1) { // markings: ovals on the head, listed by each animal
    for (int i = 0; i < PN; i++) { vec4 a = PA[i], b = PB[i]; col = mix(col, b.y < .5 ? cCream : b.y < 1.5 ? cBack : cEar, edge(oval(turned(onto(q, a.x, a.y), b.x), a.zw) * max(R, HR.y * .45))); }
  } else for (float x = -1.; x < 2.; x += 1.) { float az = x * .19, h = .10 - abs(x) * .035; col = mix(col, cMark, edge(dash(onto(q, az, .64 - abs(x) * .09), vec2(0., h), vec2(x * -.02, -h), .034) * R)); }
  float m = FACE.w, open = smoothstep(.40, .65, m);
  if (PANDA == 0 && open > 0.) { col = mix(col, cMouth, edge(oval(onto(q, 0., -.36 - .03 * m), vec2(.07 + .045 * m, .03 + .10 * m) * open) * R)); col = mix(col, cTongue, edge(max(oval(onto(q, 0., -.42 - .08 * m), vec2(.066, .05 * m) * open), oval(onto(q, 0., -.36 - .03 * m), vec2(.07 + .045 * m, .03 + .10 * m) * open)) * R)); }
  for (float s = -1.; s < 2.; s += 2.) {
    vec2 e = onto(q, s * EYE.x, EYE.y); float o = FACE.x * (1. - smoothstep(.25, .75, FACE.y));
    if (FACE.z > .5) {
      float r = length(e), a = atan(e.y, e.x * s) / (2. * PI), w = .0833, g = fract((r - .02) / w - a - LOOK.w * .8) - .5;
      col = mix(col, cCream, edge(oval(e, EYE.zw * .98) * R)); if (r < .19) col = mix(col, cEye, edge((abs(g) * w - .019) * R) * edge((r - .185) * R));
    } else if (o > .18) {
      vec2 ab = vec2(EYE.z, EYE.w * o);
      if (PANDA == 0) { col = mix(col, cIris, edge(oval(e, ab) * R)); col = mix(col, cEye, edge(oval(e - vec2(LOOK.x * .028, LOOK.y * .028 * o), ab * LOOK.z) * R)); }
      else { if (PANDA == 3 && MORE.x > 0.) { col = mix(col, cEye, edge(oval(e, ab * 1.08) * R)); col = mix(col, cIris, edge(oval(e, ab * .94) * R)); col = mix(col, cEye, edge(oval(e - vec2(LOOK.x * .02, LOOK.y * .02 * o), ab * .58) * R)); } else col = mix(col, cEye, edge(oval(e, ab) * R)); float g = smoothstep(.35, .75, o); col = mix(col, vec3(1.), edge(oval(e - vec2(-.05, .085 * o), vec2(.060, .066) * g) * R) * step(.01, g)); col = mix(col, vec3(1.), .8 * edge(oval(e - vec2(.06, -.085 * o), vec2(.028, .030) * g) * R) * step(.01, g)); }
    } else { // closed: a soft arc, up when happy
      float x = e.x / (EYE.z * .92), dir = mix(-1., 1., smoothstep(0., 1., FACE.y)), y = dir * (EYE.w * .42 * (1. - x * x) - .03), sl = dir * EYE.w * .84 * x / (EYE.z * .92);
      float dd = abs(e.y + .02 - y) / sqrt(1. + sl * sl); vec2 en = vec2((abs(x) - 1.) * EYE.z * .92, e.y + .02 + dir * .03); if (abs(x) > 1.) dd = length(en); col = mix(col, cLid, edge((dd - .034) * R));
    }
  }
  return col;
}
vec3 lining(vec3 p, int e, vec3 col) { // wrapped on the front of the ear cone
  int i = 6 + e * 2; vec3 ba = B[i].xyz - A[i].xyz; float L = length(ba); vec3 up = ba / L, v = p - A[i].xyz; float t = dot(v, up) / L; v -= up * dot(v, up);
  float r = length(v), nz = v.z / max(r, 1e-4), x = abs(dot(v, EW[e])), front = dot(v, EN[e]); if (front < 0.) return col;
  float cone = mix(A[i].w, B[i].w, clamp(t, 0., 1.)), k = clamp(nz, .22, 1.), see = smoothstep(.02, .16, nz);   // follows the ear's own outline, with a round foot
  float fa = clamp((t - .12) / .20, 0., 1.), fb = clamp((t - .20) / .18, 0., 1.), rw = A[i].w, ha = (cone - .215 * rw) * sqrt(max(0., 1. - (1. - fa) * (1. - fa))), hb = (cone - .42 * rw) * sqrt(max(0., 1. - (1. - fb) * (1. - fb)));
  if (B[i].w > .08) { vec2 u = clamp((vec2(t) - EARTOP + vec2(.40, .48)) / vec2(.40, .38), 0., 1.), c = sqrt(1. - u * u); ha *= c.x; hb *= c.y; }   // on rounded ears the lining ends well below the tip, in a round arch
  if (fa > 0. && ha > 0.) col = mix(col, cCream, edge((x - ha) * k) * see); if (fb > 0. && hb > 0.) col = mix(col, cTan, edge((x - hb) * k) * see); return col;
}
float red;                         // how much is comb
vec2 limb;                         // birds: how much of this spot is flipper and how much is foot, 0..1
vec3 paintBody(vec3 p) {
  float best = onH ? egg(p, HC, HR) : 1e3; int part = 0; float T = 0., slant = 1., wing = 1e3, feet = 1e3, flop = 1e3, comb = 1e3, dl[4]; vec3 ax = vec3(0.);
  dl[0] = dl[1] = dl[2] = dl[3] = 1e3; float de[2]; de[0] = de[1] = 1e3; int at = 0;
  uint todo = near1 & ~0xB0u, more = near2;                              // slots 4, 5 and 7 are never seen from outside
  while (todo != 0u || more != 0u) {
    int i; if (todo != 0u) { i = first(todo); todo &= todo - 1u; } else { i = 32 + first(more); more &= more - 1u; } float d = cone(p, i); int k = i < 4 ? 1 : i == 6 ? 2 : i == 8 ? 3 : i < CORE ? 9 : i < TAIL0 ? 4 + (i - LEG0) / 3 : 8;
    if (k == 2) de[0] = d; else if (k == 3) de[1] = d; else if (k == 4) dl[0] = min(dl[0], d); else if (k == 5) dl[1] = min(dl[1], d); else if (k == 6) dl[2] = min(dl[2], d); else if (k == 7) dl[3] = min(dl[3], d);
    if (PANDA == 2 && k >= 4 && k < 8) { if (k < 6) wing = min(wing, d); else feet = min(feet, d); continue; }
    if (PANDA == 2 && k == 9) { comb = min(comb, d); continue; }                // and so does a comb   // a bird's limbs go on top at the end
    if (MORE.w > 0. && (k == 2 || k == 3)) { float t = dot(p - A[i].xyz, D[i].xyz) * C[i].w; flop = min(flop, -melt(.05 - d, (t + .02) / sqrt(C[i].w), .30)); continue; }    // so do hanging ears
    if (d < best) { best = d; part = k; at = i; }
  }
  if (part == 8) { ax = B[at].xyz - A[at].xyz; T = (float(at - TAIL0) + clamp(dot(p - A[at].xyz, ax) / dot(ax, ax), 0., 1.)) * 9. / float(NP - TAIL0); }
  if (part == 8) slant = max(.3, length(normalize(ax).xy)) * TLEN;
  vec3 col = cFur; seen = part; limb = vec2(0.); red = PANDA == 2 ? edge(comb - .012) : 0.; if (PANDA == 2) limb = vec2(edge(wing - .03), edge(feet - .03)); if (MORE.w > 0.) limb.x = edge(flop);
  if (onM && min(egg(p, MC, MR), egg(p, NC, NR)) < best + .01) {
    if (PANDA == 2) return mix(cTan, cNose, edge(egg(p, NC, NR) - egg(p, MC, MR)));      // beak: upper half, lower half
    if (egg(p, NC, NR) < egg(p, MC, MR)) return cNose; vec3 d = p - MC, q = normalize(vec3(dot(d, HF), dot(d, HU), dot(d, HS)) / MR); vec2 e = onto(q, 0., -.16); float m = FACE.w, o = smoothstep(.02, .12, m);
    col = cCream; if (PANDA == 3) { col = mix(col, cFur, edge((MORE.y - q.y) * MR.y)); } if (o < 1. && abs(e.x) < .5) col = mix(col, cEye, edge((abs(e.y - .02 + .15 * abs(sin(e.x / .46 * PI))) - .05 * (1. - o)) * MR.y * .6));
    if (o > 0.) { vec2 f = onto(q, 0., -.20 - .10 * m); float mo = oval(f, vec2(.24 + .10 * m, .08 + .30 * m) * o); col = mix(col, cMouth, edge(mo * MR.y)); if (m > .2) col = mix(col, cTongue, edge(max(mo, oval(onto(q, 0., -.30 - .26 * m), vec2(.19, .16 * m)) ) * MR.y)); }
    return col;
  }
  if (part == 8) {
    if (RINGS > 0) { float r = floor(T + .5); bool odd = mod(r, 2.) > .5; return mix(odd ? cFur : cTip, odd ? cTip : cFur, edge((T - r) * slant)); }   // a ringed tail
    if (PANDA != 1) return mix(cFur, PANDA == 3 ? cTip : cPaw, edge((TIP - T) * slant));
    float r = floor(T + .5); vec3 lo = r < 1.5 ? cFur : mod(r, 2.) < .5 ? cTan : cDeep, hi = r > 7.5 ? cPaw : mod(r, 2.) > .5 ? cTan : cDeep; if (r < .5) return cFur; if (r > 8.5) return cPaw;
    return mix(hi, lo, edge((T - r) * slant));                        // stripes, blended over the nearest ring edge
  }
  for (int l = 0; l < LOOPS.z; l++) if (LEG[l].x > .01 && dl[l] < best + .07) col = mix(col, cPaw, edge(length(p - FT[l]) - LEG[l].x) * smoothstep(.07, .02, dl[l] - best));
  if (part >= 4 && part < 8) {
    int l = part - 4; vec3 d = p - FT[l]; float o = 1e3; for (int j = 0; j < LOOPS.z; j++) if (j != l) o = min(o, dl[j]);
    if (LEG[l].y > .02) { vec3 q = normalize(vec3(dot(d, PF), dot(d, PU), dot(d, PS))); float R = .17, k = LEG[l].y; col = mix(col, cPad, edge(oval(onto(q, 0., -.10), vec2(.46, .36) * k) * R)); for (float a = -1.; a < 2.; a += 1.) col = mix(col, cPad, edge(oval(onto(q, a * .62, .72 - abs(a) * .13), vec2(.19, .20) * k) * R)); }
    return mix(col, PANDA == 1 ? cBelly : cMark, .65 * clamp((.014 - (o - best)) / px * .6 + .5, 0., 1.) * step(o, .06));
  }
  if (part == 0) col = face(p, col);
  if (PANDA == 3 && MORE.z < 1. && (part == 2 || part == 3)) { int i = part * 2 + 2; float t = dot(p - A[i].xyz, D[i].xyz) * C[i].w; col = mix(col, cEar, edge((MORE.z - t) / sqrt(C[i].w))); }
  if (part == 0 || part == 2 || part == 3) { if (MORE.w < 1.) for (int e = 0; e < LOOPS.y; e++) { float d = de[e] - best; if (d < .06) col = mix(col, lining(p, e, col), smoothstep(.06, .015, d)); } return col; }
  { // trunk: stripes over the back, pale tummy underneath
    vec3 d = p - HIP; float s = dot(d, SPN) / SLEN; vec3 v = d - SPN * dot(d, SPN); float ph = atan(dot(v, SID), dot(v, DOR)), r = length(v);
    if (PANDA == 0) for (float k = 0.; k < 3.; k += 1.) { float c = .08 + k * .20, sp = .92 - abs(k - 1.) * .12, w = 1. - pow(abs(ph) / sp, 2.); if (w > 0.) col = mix(col, cMark, edge(abs(s - c) * SLEN - .043 * sqrt(w))); }
    if (PANDA == 3 && SADDLE.x > 0.) col = mix(col, cBack, edge(oval(vec2((s - (SADDLE.y + SADDLE.z) * .5) * SLEN, ph * r), vec2((SADDLE.z - SADDLE.y) * .5 * SLEN, SADDLE.x * r))));
    if (SPOTS > 0) { float d = 1e3; for (int k = 0; k < SPOTS; k++) { float n = float(k), a = fract(n * .75488 + .40) * 5.0 - 2.5, g = fract(n * .56984 + .20) * 1.80 - .72; d = min(d, length(vec2((s - g) * SLEN, (ph - a) * r)) - .060 - .050 * fract(n * .414)); } col = mix(col, cBack, edge(d)); }
    if (BIB > 0.) { vec3 w = d - SPN * SLEN; col = mix(col, cBelly, edge(max((acos(clamp(dot(normalize(w), normalize(SPN * .65 - DOR * .75)), -1., 1.)) - BIB) * length(w), best + .03 - min(min(dl[0], dl[1]), onH ? egg(p, HC, HR) : 1e3)))); }   // ends softly where legs and head begin
    if (part == 1 && BEL.z > .01) col = mix(col, cBelly, edge(oval(vec2((s - BEL.x) * SLEN, (PI - abs(ph)) * r), vec2(BEL.y * SLEN, BEL.z)))); if (PANDA == 2 && onH) { float h = egg(p, HC, HR) - best; if (SADDLE.x > 0.) col = mix(col, cCream, edge(h - .03 - SADDLE.x)); col = mix(col, SADDLE.y > 0. ? cEar : cFur, edge(h - .03)); } return col;   // a bird's tummy ends softly under its chin
  }
}

vec3 paint(vec3 p) { vec3 c = paintBody(p); c = mix(c, cTongue, red); c = mix(mix(c, cPaw, limb.y), PANDA == 3 ? cEar : cMark, limb.x); if (max(limb.x, limb.y) > .5) seen = 4; return c; }

void main() {
  px = 1. / VIEW.x; vec2 q = (gl_FragCoord.xy - ORG) * px; bool any = false;
  float top = -1e3, low = 1e3;                                           // the pet's front and back at this pixel: no need to look anywhere else
  for (int i = 0; i < COUNT; i++) {
    float r = max(A[i].w, B[i].w); if (A[i].w < .01) continue; vec2 e = q - A[i].xy, d = D[i].xy; float h = clamp(dot(e, d) / max(dot(d, d), 1e-6), 0., 1.); if (length(e - d * h) - r > RIM + .09) continue;
    any = true; if (i < 32) near1 |= 1u << uint(i); else near2 |= 1u << uint(i - 32); top = max(top, max(A[i].z, B[i].z) + r); low = min(low, min(A[i].z, B[i].z) - r);
  }
  nBody = near1 & 0x1FFFu; nLegs = near1 >> uint(LEG0) & 0xFFFu; nTail = near1 >> uint(TAIL0) | near2 << uint(32 - TAIL0);
  float hd = length(q - HC.xy); onH = hd < BEL.w + .36; onM = MR.x > 0. && length(q - MC.xy) < .6; any = any || hd < max(HR.x, HR.z) * 1.05 + RIM + .05; any = any || (onM && length(q - MC.xy) < max(MR.x, MR.z) + RIM + .05); frag = vec4(0.); if (!any) return;
  if (onH) { top = max(top, HC.z + BEL.w); low = min(low, HC.z - BEL.w); }
  float z = min(VIEW.y, top + .15), last = max(VIEW.z, low - .05), pd = 0., st = 0., near = 1e3, nearZ = 0., cand = 1e3, candZ = 0., ln = 1e3, lnZ = 0.; bool hit = false;
  for (int i = 0; i < LOOPS.x; i++) {
    float d = map(vec3(q, z)); if (d < .0012) { hit = true; break; }
    float y = 0.; if (i > 0) { y = (st * st + d * d - pd * pd) / (2. * st); if (y < 0. || y > st) y = 0.; } float e = sqrt(max(d * d - y * y, 0.));
    if (e < cand) { cand = e; candZ = z + y; } if (e < near) { near = e; nearZ = z + y; }
    if (i > 0 && d > pd && cand < .06) { if (cand < ln) { ln = cand; lnZ = candZ; } cand = 1e3; }  // skimmed past something, still going
    st = clamp(d, .004, .5); pd = d; z -= st; if (z < last) break;
  }
  float rim = clamp((RIM - near) / px + .5, 0., 1.); if (!hit && rim <= 0.) return;
  // pass 0 paints the surface we hit (or just missed), pass 1 whatever we skimmed past in front of it
  vec3 col = cOut, front = cOut; float gap = lnZ - z;
  for (int k = 0; k < LOOPS.y; k++) {
    float w = k == 0 ? (hit ? 1. : clamp(1. - near / px, 0., 1.)) : (hit && ln < .06 ? 1. : 0.); if (w <= 0.) continue;
    vec3 c = paint(vec3(q, k == 1 ? lnZ : hit ? z : nearZ)); if (k == 0) col = mix(col, c, w); else front = c;
  }
  if (hit) {
    rim = 1.; if (ln < .06) { float soft = seen == 0 ? .30 * smoothstep(.4, 1., gap) : smoothstep(.10, .34, gap); col = mix(col, PANDA == 1 ? cDeep : cMark, clamp((.028 - ln) / px + .5, 0., 1.) * soft * .9); col = mix(col, front, clamp(1. - ln / px, 0., 1.)); }
  }
  frag = vec4(col * rim, rim);
}`;

/* ---- graphics card setup ---- */
// Building the drawing program can take a second the first time, so it happens in the background and nothing freezes.
let gl = null, cv = null, prog = null, par = null, parts = [], U = {}, stage = 'off', failed = false, began = 0;
function start() {
  began = performance.now(); cv = document.createElement('canvas'); cv.width = cv.height = 512;
  gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('WebGL2 is not available');
  par = gl.getExtension('KHR_parallel_shader_compile'); prog = gl.createProgram();
  parts = [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]].map(([type, src]) => { const q = gl.createShader(type); gl.shaderSource(q, src); gl.compileShader(q); gl.attachShader(prog, q); return q; });
  gl.linkProgram(prog); stage = 'building'; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stage = 'off'; });
}
function ready() {
  if (stage === 'ready') return true; if (stage === 'off') start();
  if (par && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(parts.map(q => gl.getShaderInfoLog(q)).join('') || gl.getProgramInfoLog(prog) || 'could not build');
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray()); U = {}; const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(prog, i).name.replace('[0]', ''); U[u] = gl.getUniformLocation(prog, u); }
  stage = 'ready'; Rig.setupMs = Math.round(performance.now() - began); return true;
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), v3 = (n, v) => gl.uniform3f(U[n], v[0], v[1], v[2]);
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pa = new Float32Array(48), pb = new Float32Array(48), marks = list => { list.forEach(([az, el, rx, ry, turn = 0, col = 0], i) => { pa.set([az, el, rx, ry], i * 4); pb.set([turn, col, 0, 0], i * 4); }); gl.uniform4fv(U.PA, pa); gl.uniform4fv(U.PB, pb); gl.uniform1i(U.PN, list.length); };
const fa = new Float32Array(NP * 4), fb = new Float32Array(NP * 4), fc = new Float32Array(NP * 4), fd = new Float32Array(NP * 4), fk = new Float32Array(NP), PAINT = ['Fur:fur', 'Deep:furDeep', 'Mark:mark', 'Paw:dark', 'Cream:cream', 'Tan:tan', 'Eye:eye', 'Iris:iris', 'Mouth:mouth', 'Tongue:tongue', 'Pad:pad', 'Nose:nose', 'Belly:belly', 'Out:outline', 'Lid:lid', 'Ear:ear', 'Back:back', 'Tip:tip'].map(q => q.split(':'));

function draw3d(out, o) {
  if (!ready()) return null;                                           // still being built: draw nothing yet
  const K = Rig.core.K, p = o.pose, S = o.S, H = o.heading, ch = Math.cos(H), sh = Math.sin(H), L = (f, u, r) => [f * ch - r * sh, u + p.lift, f * sh + r * ch];
  fa.fill(0); fb.fill(0); fk.fill(.1); const world = [], bones = [];
  const put = (i, a, ra, b, rb, k = .12) => { const q = cam(a), w = cam(b); if (Math.hypot(q[0] - w[0], q[1] - w[1], q[2] - w[2]) < Math.abs(ra - rb) + .012) w[1] += Math.abs(ra - rb) + .012; fa.set([...q, ra], i * 4); fb.set([...w, rb], i * 4); fk[i] = k; const x = w[0] - q[0], y = w[1] - q[1], z = w[2] - q[2], l2 = x * x + y * y + z * z, rr = ra - rb; fc.set([l2, rr, Math.max(l2 - rr * rr, 1e-5), 1 / l2], i * 4); fd.set([x, y, z, Math.sign(rr) * rr * rr], i * 4); world.push([a, ra], [b, rb]); };

  /* trunk, neck, head */
  const hip = L(p.hf, p.hu, p.hs), chest = L(p.cf, p.cu, p.cs), ctrl = L((p.hf + p.cf) / 2, (p.hu + p.cu) / 2 + p.arch * 2, (p.hs + p.cs) / 2);
  const df = p.cf - p.hf, du = p.cu - p.hu, dl = Math.hypot(df, du) || 1, vf = du / dl, vu = -df / dl, belly = [vf * ch, vu, vf * sh];
  const trunk = [0, 1, 2, 3].map(i => [curve(hip, ctrl, chest, i / 3), lerp(K.body[0], K.body[1], i / 3) + .03 * Math.sin(Math.PI * i / 3)]);
  for (let i = 0; i < 3; i++) put(i, trunk[i][0], trunk[i][1], trunk[i + 1][0], trunk[i + 1][1], .14);
  const head = L(p.nf + K.tuckHead[0], Math.max(p.nu + K.tuckHead[1], K.head[1] + .03), p.ns), N = frame(H + p.hy, p.hp, p.hr);
  put(3, chest, K.neck[0], mix3(chest, head, .9), K.neck[1] * .92, .16); world.push([head, (K.head[0] + K.head[2]) / 2]);
  bones.push(['#ffc93c', [hip, curve(hip, ctrl, chest, .5), chest, head]]);

  /* ears */
  const earN = [], earW = [];
  if (!K.ear) { earN.push([0, 0, 0], [0, 0, 0]); earW.push([0, 0, 0], [0, 0, 0]); } else [-1, 1].forEach((sd, j) => {
    const e = p.ear, E = K.ear, b = at(head, N, E.b[0], E.b[1] - .06 * e, sd * E.b[2]), fold = E.fold || [.12, .34, .20], tip = at(head, N, E.t[0] - fold[0] * e, E.t[1] - fold[1] * e, sd * (E.t[2] + fold[2] * e));
    put(5 + j * 2, mix3(b, head, .42), E.r[0], b, E.r[2], .14); put(6 + j * 2, b, E.r[2], tip, E.r[4], .13);
    const up = unit([0, 1, 2].map(i => tip[i] - b[i])), f0 = [0, 1, 2].map(i => N.f[i] * .97 + N.s[i] * sd * .16), n = unit(f0.map((q, i) => q - up[i] * dot(f0, up))); earN.push(cam(n)); earW.push(cam(cross(up, n))); bones.push(['#3ecf8e', [head, b, tip]]);
  });

  if (K.comb) K.comb.forEach(([f, u, r], i) => put(9 + i, at(head, N, f * .8, u * .72, 0), r * .8, at(head, N, f, u, 0), r, .02));

  /* legs */
  const hide = K.peek ? 0 : smooth(p.tuck * 1.6 - .3), ft = [], lg = [], HFr = frame(H, 0, 0);
  const small = clamp(K.head[0] / .65, .5, 1);                       // a small head must not vanish into the curl
  if (hide > .05) [[-.62, .30, .30, .34], [-.38, .30, .52, .34], [-.10, .30, .50, .38], [.28, .30, .60, .36 * small], [.60, .30, .82, .34 * small]].forEach((q, i, all) => { if (i) put(8 + i, L(all[i - 1][0], all[i - 1][1], all[i - 1][2]), all[i - 1][3] * hide, L(q[0], q[1], q[2]), q[3] * hide, .14); });
  const LEGS = [[true, -1, 'fl'], [true, 1, 'fr'], [false, -1, 'hl'], [false, 1, 'hr']];
  if (K.bird) LEGS.forEach(([wing, side, n], i) => {
    const f = p[n + 'f'], u = p[n + 'u'], s = p[n + 's'], o3 = LEG0 + i * 3, line = side < 0 ? '#ff6b81' : '#4db5ff';
    if (wing) { // flipper: broad in the middle, bowed slightly outwards
      const a = L(p.cf - .02, p.cu + .06, p.cs + side * K.body[1] * .80), b = L(f, Math.max(u, .09), s), m = mix3(a, b, .52), out = [m[0] - sh * side * .05, m[1] + .02, m[2] + ch * side * .05];
      const [w0, w1, w2] = K.wing || [.115, .135, .075]; put(o3, a, w0, out, w1, .10); put(o3 + 1, out, w1, b, w2, .10); ft.push(0, 0, 0); lg.push(0, 0, 0, 0); bones.push([line, [a, out, b]]); return;
    }
    const back = p.tuckBack, r = K.paw[1], hipB = L(p.hf + .04 - .20 * back, Math.max(.16, p.hu - .36 + .22 * back), p.hs + side * .19), way = 1 - 2 * back, heel = L(f - .05 * way, Math.max(u + r, r), s), toe = L(f + .20 * way, Math.max(u + r * .9 + .06 * back, r * .9), s + side * .02), toe2 = L(f + .16 * way, Math.max(u + r * .8 + .06 * back, r * .8), s + side * .12);
    put(o3, hipB, K.leg[0], heel, K.leg[1], .05); put(o3 + 1, heel, r, toe, r * 1.05, .05); put(o3 + 2, heel, r * .9, toe2, r * .85, .05); ft.push(...cam(mix3(heel, toe, .4))); lg.push(0, 0, 0, 0); bones.push([line, [hipB, heel, toe]]);
  }); else LEGS.forEach(([front, side, n], i) => {
    const ff = p[n + 'f'], fu = p[n + 'u'], fs = p[n + 's'], r = K.paw[2] * .96;
    const j0 = front ? L(p.cf + vf * .10 + .02, p.cu + vu * .14, p.cs + side * .27 * K.body[1] / .45) : L(p.hf + vf * .10, p.hu + vu * .14, p.hs + side * .29 * K.body[0] / .52);
    const lift = smooth((fu - .30) / .45), foot = L(ff, fu + r + .01, fs); foot[1] = Math.max(foot[1], r + .01);
    const m = mix3(j0, foot, .5), dist = Math.hypot(foot[0] - j0[0], foot[1] - j0[1], foot[2] - j0[2]), bend = Math.sqrt(Math.max(.0004, .1444 - dist * dist / 4)) * 1.3 * (front ? -1 : 1);
    const c = [m[0] + ch * bend - sh * side * lift * .10, m[1] - lift * .10, m[2] + sh * bend + ch * side * lift * .10], mid = curve(j0, c, foot, .5), o3 = LEG0 + i * 3, toe = .10 * (1 - lift);
    put(o3, j0, K.leg[0], mid, (K.leg[0] + K.leg[1]) / 2, .12); put(o3 + 1, mid, (K.leg[0] + K.leg[1]) / 2, foot, K.leg[1], .12); put(o3 + 2, [foot[0] - ch * .03, foot[1], foot[2] - sh * .03], r, [foot[0] + ch * toe, foot[1], foot[2] + sh * toe], r * (1 + .06 * lift), .12);
    const mid3 = [foot[0] + ch * toe * .4, foot[1], foot[2] + sh * toe * .4]; ft.push(...cam(mid3)); const gone = front || K.peek ? hide : Math.max(hide, smooth(p.tuckBack)); lg.push(K.sockR * (1 - gone), smooth((lift - .6) / .4), 0, 0);
    bones.push([side < 0 ? '#ff6b81' : '#4db5ff', [j0, mid, foot]]);
  });

  /* tail */
  let tp = L(p.hf - .30 - .1 * vf, p.hu + .10 - .16 * vf, p.hs); const tail = [], TL = K.tail.len;
  for (let i = 0; i <= TAIL_N; i++) {
    const t = i / TAIL_N, r = K.tail.r(t); if (tp[1] < r * .98) tp = [tp[0], r * .98, tp[2]]; tail.push([tp, r]);
    const y = o.lag[i] + Math.PI + p.ty + p.tw * t, q = p.tb + p.tc * t + p.tq * t * t; tp = [tp[0] + Math.cos(y) * Math.cos(q) * TL, tp[1] + Math.sin(q) * TL, tp[2] + Math.sin(y) * Math.cos(q) * TL];
  }
  const on = u => { const i = Math.min(TAIL_N - 1, Math.floor(u)), f = u - i; return [mix3(tail[i][0], tail[i + 1][0], f), lerp(tail[i][1], tail[i + 1][1], f)]; };
  for (let i = 0; i < TAIL; i++) { const a = on(i / TAIL * TAIL_N), b = on((i + 1) / TAIL * TAIL_N); put(TAIL0 + i, a[0], a[1], b[0], b[1], Math.max(.012, .16 - i * .036)); }
  bones.push(['#b48cff', tail.filter((_, i) => i % 3 === 0).map(q => q[0])]);

  /* where it lands on screen */
  const hc = cam(head), hr = Math.max(Math.max(...K.head) * (K.flat ? 1 : 1.35), K.flat ? 0 : Math.max(K.muzzle[0] + K.muzzle[2], K.nose[0] + K.nose[2]) + .08); let x0 = hc[0] - hr, x1 = hc[0] + hr, y0 = hc[1] - hr, y1 = hc[1] + hr, z0 = hc[2] - hr, z1 = hc[2] + hr;
  for (let i = 0; i < NP; i++) for (const f of [fa, fb]) { const r = f[i * 4 + 3]; if (r < .01) continue; const [x, y, z] = [f[i * 4], f[i * 4 + 1], f[i * 4 + 2]]; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); }
  const pad = .085 + 2.5 / S, X = Math.floor(o.x + (x0 - pad) * S), Y = Math.floor(o.y - (y1 + pad) * S), w = Math.ceil((x1 - x0 + pad * 2) * S) + 1, h = Math.ceil((y1 - y0 + pad * 2) * S) + 1;

  /* shadow: every part dropped onto the ground, then blurred */
  const q4 = .25, sz = Math.ceil(S * 10 * q4), sA = layer('shA', sz, sz), sB = layer('shB', sz, sz), a = sA.g, cx = sz / 2, cy = sz * .6; a.fillStyle = '#000';
  for (const [v, r] of world) { a.beginPath(); a.ellipse(cx + (v[0] + v[1] * .42) * S * q4, cy + (v[2] - v[1] * .10) * SP * S * q4, r * .95 * S * q4, r * SP * S * q4, 0, 0, TAU); a.fill(); }
  sB.g.filter = `blur(${Math.max(1, S * .10 * q4)}px)`; sB.g.drawImage(sA, 0, 0); sB.g.filter = 'none'; out.save(); out.globalAlpha = o.shadow == null ? .22 : o.shadow; out.drawImage(sB, o.x - cx / q4, o.y - cy / q4, sz / q4, sz / q4); out.restore();

  /* the pet */
  if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, Math.ceil(w / 256) * 256); cv.height = Math.max(cv.height, Math.ceil(h / 256) * 256); }
  gl.viewport(0, 0, w, h); gl.scissor(0, 0, w, h); gl.enable(gl.SCISSOR_TEST);
  gl.uniform4fv(U.A, fa); gl.uniform4fv(U.B, fb); gl.uniform4fv(U.C, fc); gl.uniform4fv(U.D, fd); gl.uniform1fv(U.KK, fk); v3('HC', hc); v3('HF', cam(N.f)); v3('HU', cam(N.u)); v3('HS', cam(N.s)); v3('HR', K.head);
  if (K.flat) { v3('MC', [0, 0, 0]); v3('MR', [0, 0, 0]); v3('NC', [0, 0, 0]); v3('NR', [1, 1, 1]); } else { const m = K.muzzle, n = K.bird ? [K.nose[0] - .03 * p.mouth, K.nose[1] - .13 * p.mouth, ...K.nose.slice(2)] : K.nose; v3('MC', cam(at(head, N, m[0], m[1], 0))); v3('MR', m.slice(2)); v3('NC', cam(at(head, N, n[0], n[1], 0))); v3('NR', n.slice(2)); }
  gl.uniform3fv(U.FT, ft); gl.uniform4fv(U.LEG, lg); v3('PF', cam(HFr.f)); v3('PU', cam(HFr.u)); v3('PS', cam(HFr.s)); gl.uniform3fv(U.EN, earN.flat()); gl.uniform3fv(U.EW, earW.flat());
  const sp = [0, 1, 2].map(i => chest[i] - hip[i]), sl = Math.hypot(...sp) || 1; v3('HIP', cam(hip)); v3('SPN', cam(sp.map(q => q / sl))); v3('DOR', cam(belly.map(q => -q))); v3('SID', cam(HFr.s)); gl.uniform1f(U.SLEN, sl);
  gl.uniform4f(U.EYE, ...K.eyes); gl.uniform4f(U.FACE, p.eye, p.happy, p.dz, p.mouth); gl.uniform4f(U.LOOK, p.gx || 0, p.gy || 0, K.pupil, o.t || 0); const bib = K.peek ? 1 : smooth((Math.max(p.flu, p.fru) - 1) / .5); gl.uniform4f(U.BEL, K.tummy[0], Math.max(.001, K.tummy[1] * bib), Math.max(.001, K.tummy[2] * bib), hr); gl.uniform1f(U.TIP, K.tail.tip); gl.uniform1f(U.TLEN, TL * 3); gl.uniform1i(U.PANDA, K.dog ? 3 : K.bird ? 2 : K.flat ? 0 : 1); const lk = K.look || {}, sd = lk.saddle || [0, 0, 0]; marks(lk.marks || []); gl.uniform1i(U.SPOTS, lk.spots || 0); gl.uniform1f(U.BIB, lk.bib || 0); gl.uniform1f(U.EARTOP, (K.ear && K.ear.top) || .82); gl.uniform1i(U.RINGS, K.tail.rings ? 1 : 0); gl.uniform4f(U.MORE, lk.iris ? 1 : 0, lk.snout == null ? 1 : lk.snout, lk.earTip || 2, lk.floppy ? 1 : 0); gl.uniform3f(U.SADDLE, ...sd);
  for (const [u, k] of PAINT) if (U['c' + u]) v3('c' + u, rgb(K.col[k] || (k === 'lid' ? K.col.eye : K.col.furDeep)));
  gl.uniform3i(U.LOOPS, 90, 2, 4); gl.uniform1i(U.COUNT, NP); gl.uniform2f(U.ORG, o.x - X, h - (o.y - Y)); gl.uniform3f(U.VIEW, S, z1 + .15, z0 - .05); gl.drawArrays(gl.TRIANGLES, 0, 3);
  out.drawImage(cv, 0, cv.height - h, w, h, X, Y, w, h);

  const spot = v => { const q = cam(v); return [o.x + q[0] * S, o.y - q[1] * S]; };
  if (o.bones) { out.save(); out.lineCap = 'round'; for (const [col, js] of bones) { const s2 = js.map(spot); out.strokeStyle = col; out.lineWidth = S * .045; out.beginPath(); s2.forEach((k, i) => (i ? out.lineTo(...k) : out.moveTo(...k))); out.stroke(); out.fillStyle = '#fff'; s2.forEach(k => { out.beginPath(); out.arc(k[0], k[1], S * .045, 0, TAU); out.fill(); out.lineWidth = S * .02; out.stroke(); }); } out.restore(); }
  const hs = spot(head); return { headX: hs[0], headY: hs[1], headR: S };
}

const give = e => { failed = true; Rig.error3d = String(e.message || e); console.error('3D drawing is off: ' + Rig.error3d); };
Rig.drawPanda = (out, o) => { if (!failed && !Rig.flat2d) try { return draw3d(out, o); } catch (e) { give(e); } return draw2d(out, o); };
Rig.is3d = () => stage === 'ready' && !failed && !Rig.flat2d;
Rig.ready = new Promise(done => { const look = () => { try { if (ready()) return done(); } catch (e) { give(e); return done(); } setTimeout(look, 30); }; look(); });
})();
