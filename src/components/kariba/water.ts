import { archCentre, radius } from "./landscape"

export const vertexShader = /* glsl */ `
  varying vec3 surface;
  void main() {
    surface = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(surface, 1.0);
  }
`

export const fragmentShader = /* glsl */ `
  varying vec3 surface;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .11369, .13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    vec2 i = floor(p);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  void main() {
    bool lake = surface.y > -90.;
    float toDam = length(vec2(surface.x, surface.z - ${archCentre.toFixed(1)})) - ${radius.toFixed(1)};
    if (lake && (surface.z > 125. || toDam < 6.)) discard;
    vec2 p = surface.xz;
    vec2 current = vec2(p.x * .045, p.y * .35 + .1 * surface.y);
    float wave = .72 * noise(current) + .28 * noise(current * 2.3);
    float shade = noise(p * .011 + wave * .14);
    float bank = abs(p.x) + 35. * sin(.025 * p.y) + wave * 22.;
    float reflection = smoothstep(90., 250., bank);
    float shine = 1. - smoothstep(0., 140., abs(p.x - 57. - .14 * p.y));
    vec3 deep = vec3(.003, .067, .144);
    vec3 blue = vec3(.009, .306, .503);
    vec3 water = mix(deep, blue, .1 + shade * .56 + wave * .33);
    water = mix(water, vec3(.003, .052, .094), reflection * .81);
    water += vec3(.029, .119, .120) * shine * wave;
    water += vec3(.59,.79,.8) * smoothstep(.76, .965, wave) * (.15 + shine);
    if (lake) {
      water *= .63 + .37 * smoothstep(8., 42., toDam + wave * 6.);
      water = mix(water, vec3(.12,.36,.49), smoothstep(110., 760., -p.y) * .65);
    } else {
      water = mix(water, vec3(.006, .118, .119), .37);
      water *= .28 + .63 * smoothstep(-35., 108., p.y + wave * 7.);
    }
    gl_FragColor = vec4(water, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
