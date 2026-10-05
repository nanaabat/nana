import * as THREE from "three";

/**
 * Shaded frame for display meshes.
 * Crease edges stay. A flat tessellation diagonal does not.
 * The key light is world-locked and Z-up, and it casts a soft contact shadow.
 */
export const CHRONICLE_CREASE_DEGREES = 20;
export const CHRONICLE_EDGE = "#1c2128";
export const CHRONICLE_SHADOW_OPACITY = 0.34;

export function enableChronicleShade(renderer: THREE.WebGLRenderer): void {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

/** Darken the grazing angle so a smooth face still has a readable outline. */
export function prepareChronicleSurface(material: THREE.MeshStandardMaterial): void {
  material.polygonOffset = true;
  material.polygonOffsetFactor = 1;
  material.polygonOffsetUnits = 1;
  material.shadowSide = THREE.FrontSide;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `float esiRim = smoothstep(0.22, 0.78, 1.0 - abs(dot(normalize(normal), normalize(vViewPosition))));
gl_FragColor.rgb *= mix(1.0, 0.62, esiRim);
#include <dithering_fragment>`,
    );
  };
}

export function chronicleEdgeMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color: CHRONICLE_EDGE });
}

export function addChronicleCreases(
  mesh: THREE.Mesh,
  edges: THREE.Material,
  cast = true,
): void {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, CHRONICLE_CREASE_DEGREES),
    edges,
  );
  lines.userData.chronicleEdge = true;
  mesh.add(lines);
}

/** Horizontal floor in the Z-up frame. PlaneGeometry already faces +Z. */
export function chronicleContactGround(span: number, floorZ: number): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(span * 8, span * 8),
    new THREE.ShadowMaterial({ opacity: CHRONICLE_SHADOW_OPACITY, depthWrite: false }),
  );
  ground.name = "chronicle-ground";
  ground.position.z = floorZ;
  ground.receiveShadow = true;
  ground.userData.chronicleGround = true;
  return ground;
}

export function armChronicleKeyShadow(light: THREE.DirectionalLight, span: number): void {
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  const cam = light.shadow.camera;
  const extent = span * 2;
  cam.left = -extent;
  cam.right = extent;
  cam.top = extent;
  cam.bottom = -extent;
  cam.near = Math.max(span * 0.02, 0.01);
  cam.far = span * 10;
  light.shadow.bias = -0.00015;
  light.shadow.normalBias = span * 0.01;
  cam.updateProjectionMatrix();
}

/** Sky is +Z. Three's hemisphere otherwise treats +Y as the sky. */
export function chronicleHemisphere(intensity: number): THREE.HemisphereLight {
  const hemi = new THREE.HemisphereLight("#f4f6f8", "#8d847c", intensity);
  hemi.position.set(0, 0, 1);
  return hemi;
}
