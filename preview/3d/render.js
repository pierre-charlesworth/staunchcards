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
  const body = new Uint8Array(CELL * CELL * 4);
  const solid = (x, y) => x >= 0 && x < CELL && y >= 0 && y < CELL && body[4 * (y * CELL + x) + 3] > 0;
  /* Whether every pixel of a stamp, with its bottom left corner at (x, y), has model under it and beside it. */
  const inside = (s, x, y) => {
    const { data, width } = s.quad.material.uniforms.map.value.image, left = x + CELL / 2, low = y + FEET;
    for (let i = 0; i < data.length / 4; i++){
      if (!data[4 * i + 3]) continue;
      const px = left + i % width, py = low + Math.floor(i / width);
      if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => solid(px + dx, py + dy))) return false;
    }
    return true;
  };
  return {
    canvas: renderer.domElement,
    renderer,
    draw(model){
      scene.clear(); scene.add(model.holder);
      model.holder.updateMatrixWorld(true);
      // the model alone first, to know its silhouette
      for (const s of model.b.stamps) s.quad.visible = false;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, CELL, CELL, body);
      model.head.getWorldPosition(head);
      for (const s of model.b.stamps){
        s.anchor.getWorldPosition(v);
        const towards = s.facing ? n.copy(s.facing).applyQuaternion(s.anchor.getWorldQuaternion(q)).z : 1;
        s.quad.visible = !s.hidden && towards > .2;
        // whole pixels, whatever the size: an odd width centres on a half pixel
        let x = Math.round(v.x - s.w / 2);
        const y = Math.round(v.y - s.h / 2);
        // A detail on a surface never pokes past the outline, where it would clot into a black lump: it slides in
        // towards the head, and is dropped if it still doesn't fit. Seen nearly head on, it stays where it is.
        if (s.facing && s.quad.visible && towards < .9){
          const way = Math.sign(head.x - v.x) || 1, fit = [0, 1, 2, 3, 4].find(d => inside(s, x + way * d, y));
          if (fit === undefined) s.quad.visible = false;
          else x += way * fit;
        }
        s.quad.position.set(x + s.w / 2, y + s.h / 2, v.z + (s.facing ? 4 : 1));
      }
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(screen, flat);
      return renderer.domElement;
    },
  };
}
