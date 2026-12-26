// Hair that answers to the pace: a steady push from the air as someone runs into it, loose ends that flutter, and a
// bounce with every stride. It is bent in the vertex shader, so it costs no work on the main thread beyond four numbers
// a person. Everything here is in the space of the model at rest: centimetres, x to the side, y to the back, z up.

const { PI, exp, hypot } = Math;

// uHair: how hard the air pushes (0 to 1), how far through the stride, the flutter's own clock, how lively the stride is
const head = "uniform vec4 uHair;";

/** Short hair. Every lock runs from v = 1 at the root to v = 0 at the tip; the root never moves. */
export const SHORT = {
  key: "hair",
  vhead: head,
  vbegin: `{float tip=1.-uv.y;tip*=sqrt(tip);float w=uHair.x,f=uHair.z,a=uv.x*7.;
    // some locks lie looser than others, and those fly further
    float loose=.5+.5*sin(uv.x*19.+2.*sin(uv.x*4.3));loose=.55+1.35*loose*loose*loose;
    vec3 n=normalize(position-vec3(0.,-1.,167.));
    // neighbouring locks move nearly together, those further off do not
    float s1=sin(f+a+position.z*.2),s2=sin(f*1.7-a*1.9+position.x*.35);
    vec3 d=vec3(1.5*s1+.9*s2,2.6+.9*s2,1.1+1.4*s1)*w*loose;
    d.z+=sin(uHair.y*2.-.9)*1.3*uHair.w;
    // pressed back along the skull, never into it
    d-=n*min(0.,dot(d,n));
    transformed+=d*tip;}`,
};

/** A ponytail: it swings from where it is tied, the end later than the start, and lifts off the back with speed. */
export const TAIL = {
  key: "tail",
  vhead: head,
  vbegin: `{vec3 o=vec3(0.,12.,163.),q=transformed-o;float d=length(q),
    k=smoothstep(3.,30.,d)*smoothstep(8.5,12.,position.y),w=uHair.x,late=d*.045;
    float up=k*(.75*w+.2*uHair.w*sin(uHair.y*2.-late*2.)+.06*w*sin(uHair.z+d*.2)),
      side=k*(.55*uHair.w*sin(uHair.y-late)+.09*w*sin(uHair.z*.8+d*.16));
    float c=cos(up),s=sin(up);q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);
    c=cos(side);s=sin(side);q=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c);
    transformed=o+q;}`,
};

/**
 * What moves one head of hair. `value` is a Vector4 for uHair. The hair follows the pace like a weight on a soft spring:
 * a moment late, and a little past the mark when someone stops.
 */
export const sway = (value) => {
  let push = 0,
    rate = 0;
  const seed = Math.random() * 10;
  value.z = seed;
  return {
    uniforms: { uHair: { value } },
    /** speed in m/s, stride: how far through the stride in radians, dt in seconds. Still: the hair hangs. */
    update(speed, stride, dt, still) {
      if (still) {
        push = rate = 0;
        value.set(0, 0, seed, 0);
        return;
      }
      // 3 m/s gives a bit over half, 6 m/s four fifths; faster scrolling hardly adds more, so it never lies flat
      const to = 0.05 + 0.95 * (1 - exp(-Math.abs(speed) / 3.6));
      // in short steps, so a slow frame does not make the spring jump
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        rate += (24 * (to - push) - 5 * rate) * h;
        push += rate * h;
      }
      value.x = Math.max(0, push);
      value.y = stride;
      // its own clock, faster with speed: time multiplied by speed would skip whenever the speed changes
      value.z = (value.z + dt * (1.6 + 15 * value.x)) % (200 * PI);
      value.w = Math.max(0, value.x - 0.05);
    },
  };
};

/** How fast something really moved since the last call, whatever moved it. A leap to another place does not count. */
export const pacer = () => {
  let x = 0,
    z = 0,
    speed = 0;
  return (p, dt) => {
    const v = dt > 0 ? hypot(p.x - x, p.z - z) / dt : 0;
    x = p.x;
    z = p.z;
    if (v < 9) speed += (v - speed) * (1 - exp(-dt * 12));
    return speed;
  };
};
