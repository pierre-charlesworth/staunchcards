/* Draws one posed model into a tiny transparent picture: flat two-tone colours, no smoothing, 1px ink outlines. */
import * as THREE from 'three';

export const CELL = 64;          // pixels each way: the largest forms, plus room to turn, hop and flap
export const FEET = 6;           // rows kept below the feet

const post = {
  uniforms: { scene: { value: null }, depth: { value: null } },
  vertexShader: `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`,
  // Outside the model: any of the 8 neighbours being solid makes this pixel ink (as the 2D art's MaxFilter does).
  // Inside: a nearer, different part to the side or above/below draws its line here.
  fragmentShader: `uniform sampler2D scene, depth;
    const vec3 INK = vec3(40., 32., 48.) / 255.;
    vec4 at(ivec2 p){ return texelFetch(scene, clamp(p, ivec2(0), ivec2(${CELL - 1})), 0); }
    void main(){
      ivec2 p = ivec2(gl_FragCoord.xy);
      vec4 me = at(p);
      if (me.a == 0.){
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
          if (at(p + ivec2(x, y)).a > 0.){ gl_FragColor = vec4(INK, 1.); return; }
        gl_FragColor = vec4(0.); return;
      }
      float z = texelFetch(depth, p, 0).r;
      ivec2 side[4] = ivec2[](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
      for (int i = 0; i < 4; i++){
        vec4 n = at(p + side[i]);
        if (n.a > 0. && n.a < .99 && me.a < .99 && abs(n.a - me.a) > .002 && texelFetch(depth, p + side[i], 0).r < z - .004){
          gl_FragColor = vec4(INK, 1.); return;
        }
      }
      gl_FragColor = vec4(me.rgb, 1.);
    }`,
};

export function makeRenderer(){
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1); renderer.setSize(CELL, CELL, false);
  renderer.setClearColor(0x000000, 0);
  const target = new THREE.WebGLRenderTarget(CELL, CELL, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  target.depthTexture = new THREE.DepthTexture(CELL, CELL);
  const camera = new THREE.OrthographicCamera(-CELL / 2, CELL / 2, CELL - FEET, -FEET, 1, 200);
  camera.position.z = 100;
  const scene = new THREE.Scene();
  const screen = new THREE.Scene(), flat = new THREE.Camera();
  const material = new THREE.ShaderMaterial({ ...post, depthTest: false, depthWrite: false });
  material.uniforms.scene.value = target.texture; material.uniforms.depth.value = target.depthTexture;
  const full = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); full.frustumCulled = false; screen.add(full);

  const v = new THREE.Vector3(), n = new THREE.Vector3(), head = new THREE.Vector3(), q = new THREE.Quaternion();
  const whole = new Uint8Array(CELL * CELL * 4);
  const id = (mask, x, y) => x >= 0 && x < CELL && y >= 0 && y < CELL ? mask[4 * (y * CELL + x) + 3] : 0;
  const read = into => {
    renderer.setRenderTarget(target); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, CELL, CELL, into);
    return into;
  };
  /* Whether a stamp with its bottom left corner at (x, y) lies wholly on its own part: nothing in front of it,
     and the part carrying on beside it, so that it never touches the outline. */
  const fits = (s, own, x, y) => {
    const { data, width } = s.quad.material.uniforms.map.value.image, left = x + CELL / 2, low = y + FEET;
    for (let i = 0; i < data.length / 4; i++){
      if (!data[4 * i + 3]) continue;
      const px = left + i % width, py = low + Math.floor(i / width);
      if (id(whole, px, py) !== id(own, px, py)) return false;
      if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => id(own, px + dx, py + dy))) return false;
    }
    return true;
  };
  return {
    canvas: renderer.domElement,
    renderer,
    draw(model){
      scene.clear(); scene.add(model.holder);
      model.holder.updateMatrixWorld(true);
      // the model without its details first, then each part that carries any, on its own
      const meshes = [];
      model.turn.traverse(o => { if (o.isMesh) meshes.push(o); });
      for (const s of model.b.stamps) s.quad.visible = false;
      read(whole);
      const parts = new Map();
      for (const s of model.b.stamps){
        const part = s.anchor.parent;
        if (!s.facing || parts.has(part)) continue;
        for (const o of meshes) o.visible = o.parent === part;
        parts.set(part, read(new Uint8Array(CELL * CELL * 4)));
      }
      for (const o of meshes) o.visible = true;
      model.head.getWorldPosition(head);
      for (const s of model.b.stamps){
        s.anchor.getWorldPosition(v);
        const towards = s.facing ? n.copy(s.facing).applyQuaternion(s.anchor.getWorldQuaternion(q)).z : 1;
        let shown = true;                                        // a detail goes when its part is put away
        for (let o = s.anchor; o; o = o.parent) shown &&= o.visible;
        s.quad.visible = shown && !s.hidden && towards > .4;
        // whole pixels, whatever the size: an odd width centres on a half pixel
        let x = Math.round(v.x - s.w / 2), z = v.z + 1;
        let y = Math.round(v.y - s.h / 2);
        // A detail on a surface is shown whole or not at all: it may slide a little towards the head to fit.
        if (s.facing && s.quad.visible){
          const way = Math.sign(head.x - v.x) || 1, own = parts.get(s.anchor.parent);
          // an eye may also move a pixel up or down, rather than be lost
          const eye = /^(eye|shut)/.test(s.name), spot = [0, 1, 2, 3].flatMap(d => (eye ? [0, -1, 1] : [0]).map(up => [way * d, up]))
            .find(([dx, up]) => fits(s, own, x + dx, y + up));
          if (spot){ x += spot[0]; y += spot[1]; z = 90; }
          // mostly facing us (as when walking), it stays put, and hides behind what is in front; sunglasses hold on longer
          else if (towards < (s.w > 6 ? .6 : .72)) s.quad.visible = false;
        }
        s.quad.position.set(x + s.w / 2, y + s.h / 2, z);
      }
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(screen, flat);
      return renderer.domElement;
    },
  };
}
