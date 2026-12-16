// The glyph lives on the glass itself. Evaluate it at display resolution so
// the small strokes stay clear in both eyes without updating a texture.
const glass = /* glsl */ `
  varying vec3 localPoint;
  varying float facing;
  uniform int glyph;
  uniform float seconds, glow, focus;
  uniform vec3 tint;

  float capsule(vec2 p, float halfLength) {
    return length(vec2(p.x, max(abs(p.y) - halfLength, 0.0)));
  }

  float symbolDistance(vec2 p) {
    if (glyph == 1) {
      // Listening. One round-ended bar per column, out of phase.
      float i = clamp(floor(p.x * 5.0 + 0.5), -2.0, 2.0);
      float wave = 0.84 + 0.16 * sin(seconds * 5.3 - i * 1.8);
      float h = (0.425 - abs(i) * 0.16) * wave;
      return capsule(p - vec2(i * 0.2, 0.0), h) - 0.064;
    }
    if (glyph == 2) {
      // Speaking. A speaker cone and two sound arcs.
      p.x += 0.025;
      float cone = max(abs(p.x + 0.16) - 0.104, abs(p.y) - p.x - 0.375);
      float base = max(abs(p.x + 0.32) - 0.087, abs(p.y) - 0.105);
      vec2 q = p + vec2(0.135, 0.0);
      float pulse = 0.009 * sin(seconds * 4.2);
      float arcs = min(abs(length(q) - 0.35), abs(length(q) - 0.59 - pulse));
      return min(min(cone, base) - 0.032, max(arcs, abs(q.y) - q.x) - 0.05);
    }
    if (glyph == 3) {
      float i = clamp(floor(p.x / 0.285 + 0.5), -1.0, 1.0);
      return length(p - vec2(i * 0.285, 0.0)) - 0.086 - 0.018 * sin(seconds * 4.0 - i * 1.5);
    }

    // Microphone with an open cradle, stem and foot.
    float mic = abs(capsule(p - vec2(0.0, 0.18), 0.124) - 0.162);
    float cradle = p.y < 0.0 ? abs(length(p) - 0.329)
      : length(vec2(abs(p.x) - 0.329, max(p.y - 0.072, 0.0)));
    float stem = capsule(p - vec2(0.0, -0.4), 0.076);
    float foot = capsule(vec2(p.y + 0.476, p.x), 0.132);
    return min(min(mic, cradle), min(stem, foot)) - 0.05;
  }

  void main() {
    vec3 n = normalize(localPoint);
    // Keep the glass dark under the icon. Cool light collects on the
    // underside and a narrow highlight follows the silhouette in each eye.
    float edge = 1.0 - clamp(facing, 0.0, 1.0);
    float pool = smoothstep(0.4, 0.94, dot(n.xy, vec2(0.38, -0.92)));
    vec3 color = mix(vec3(0.003, 0.052, 0.043), vec3(0.014, 0.16, 0.135), 0.52 + n.y * 0.48);
    color += tint * (0.055 * glow + 0.43 * edge + 0.34 * pool);
    float reflection = max(dot(n, vec3(-0.435, 0.66, 0.61)), 0.0);
    color += vec3(0.73, 1.0, 0.91) * (0.25 * pow(reflection, 18.0) + 0.54 * pow(reflection, 176.0));
    vec3 rim = mix(vec3(0.59, 1.0, 0.89), vec3(0.86, 1.0, 0.48), focus);
    color = mix(color, rim, smoothstep(0.55 - 0.12 * focus, 0.77, edge));

    float aa = max(0.001, fwidth(localPoint.x) * 0.55);
    float icon = 1.0 - smoothstep(-aa, aa, symbolDistance(localPoint.xy));
    gl_FragColor = vec4(mix(color, vec3(1.0), icon * step(0.0, n.z)), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createVoiceOrb(T) {
  const object = new T.Group();
  object.name = 'voice-orb';
  const uniforms = {
    glyph: { value: 0 },
    focus: { value: 0 },
    seconds: { value: 0 },
    glow: { value: 0 },
    tint: { value: new T.Color() },
  };
  const body = new T.Mesh(
    new T.SphereGeometry(0.5, 48, 32),
    new T.ShaderMaterial({
      uniforms,
      toneMapped: false,
      vertexShader: `
        varying vec3 localPoint;
        varying float facing;
        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          localPoint = 2.0 * position;
          facing = dot(normalize(normalMatrix * normal), normalize(-view.xyz));
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: glass,
    }),
  );
  const halo = new T.Mesh(
    new T.PlaneGeometry(1.48, 1.48),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        varying vec2 offset;
        void main() {
          offset = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 offset;
        uniform vec3 tint;
        uniform float glow, focus;
        void main() {
          float falloff = clamp((0.74 - length(offset)) / 0.24, 0.0, 1.0);
          gl_FragColor = vec4(tint, falloff * falloff * (0.19 + glow * 0.19 + focus * 0.23));
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  halo.renderOrder = 5;
  object.add(body, halo);

  let still = false;
  let active = false;
  function update(phase, focused, reducedMotion) {
    object.userData.phase = phase;
    const mode = { listening: 1, speaking: 2, loading: 3, syncing: 3 }[phase] || 0;
    active = mode !== 0;
    still = reducedMotion;
    uniforms.glyph.value = mode;
    uniforms.focus.value = focused ? 1 : 0;
    uniforms.tint.value.set(
      phase === 'listening' ? '#85f8b8' : phase === 'speaking' ? '#71dfff' : '#58ebd7',
    );
    tick(0);
  }

  function tick(timeMs) {
    const t = still ? 0 : timeMs * 0.001;
    uniforms.seconds.value = t;
    uniforms.glow.value = active ? 0.79 + 0.21 * Math.sin(2.7 * t) : 0.24 + 0.1 * Math.sin(t);
  }

  update('idle', false, false);
  return { object, update, tick };
}
