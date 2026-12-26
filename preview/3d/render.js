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

  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    canvas: renderer.domElement,
    renderer,
    draw(model){
      scene.clear(); scene.add(model.holder);
      model.holder.updateMatrixWorld(true);
      for (const s of model.b.stamps){
        s.anchor.getWorldPosition(v);
        s.quad.visible = !s.hidden && (!s.facing || n.copy(s.facing).applyQuaternion(s.anchor.getWorldQuaternion(q)).z > .2);
        // whole pixels, whatever the size: an odd width centres on a half pixel
        s.quad.position.set(Math.round(v.x - s.w / 2) + s.w / 2, Math.round(v.y - s.h / 2) + s.h / 2, v.z + 1);
      }
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(screen, flat);
      return renderer.domElement;
    },
  };
}
