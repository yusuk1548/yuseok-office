import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

export const STUDIO_BG_HEX = 0xd4d4d6;
export const MODEL_SCALE = 0.1; // Convert office.glb millimeters to centimeters

export function createRenderers(webglContainer, css3dContainer) {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const webglRenderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  webglRenderer.setSize(width, height);
  webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
  webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  webglRenderer.toneMappingExposure = 1.08;
  webglRenderer.shadowMap.enabled = true;
  webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Static architectural scene: bake shadow map once after office.glb loads
  webglRenderer.shadowMap.autoUpdate = false;
  webglRenderer.setClearColor(STUDIO_BG_HEX, 1);
  webglContainer.appendChild(webglRenderer.domElement);

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.setSize(width, height);
  cssRenderer.domElement.style.position = 'absolute';
  cssRenderer.domElement.style.top = '0';
  cssRenderer.domElement.style.left = '0';
  css3dContainer.appendChild(cssRenderer.domElement);

  return { webglRenderer, cssRenderer };
}

export function createStudioScene(webglRenderer) {
  const scene = new THREE.Scene();
  // Clean studio backdrop color (#d4d4d6)
  scene.background = new THREE.Color(STUDIO_BG_HEX);

  // Architectural studio lighting rig tuned for PBR material contrast & crisp soft shadows
  const hemiLight = new THREE.HemisphereLight(0xf9fafc, 0xb8bac0, 0.82);
  hemiLight.position.set(0, 260, 0);
  scene.add(hemiLight);

  // Main key directional light casting crisp yet soft architectural studio shadows
  const keyLight = new THREE.DirectionalLight(0xfff9f0, 2.45);
  keyLight.position.set(150, 265, 185);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 40;
  keyLight.shadow.camera.far = 650;
  const shadowExtent = 155;
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 0.5;
  keyLight.shadow.radius = 2.4;
  scene.add(keyLight);

  // Cool studio rim light from back-left to accentuate brushed silver & leather highlights
  const rimLight = new THREE.DirectionalLight(0xeef3fa, 0.58);
  rimLight.position.set(-175, 155, -145);
  scene.add(rimLight);

  // Warm cozy PointLight positioned beneath the desk lamp shade on the left side of the desk
  // (Desk lamp mesh Object_17/Object_28 sits around x=-46.5, y=76..124, z=-8.4 cm)
  const deskLampLight = new THREE.PointLight(0xffd79e, 60, 170, 1.45);
  deskLampLight.position.set(-46.5, 108, -7.5);
  deskLampLight.castShadow = false;
  scene.add(deskLampLight);

  // Transparent floor shadow catcher plane for crisp, soft contact shadows on #d4d4d6 backdrop
  const shadowPlaneGeo = new THREE.PlaneGeometry(1600, 1600);
  const shadowPlaneMat = new THREE.ShadowMaterial({
    color: 0x1c1e22,
    opacity: 0.34,
  });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.05;
  shadowPlane.receiveShadow = true;
  shadowPlane.name = 'StudioShadowFloor';
  scene.add(shadowPlane);

  // Load studio.hdr for realistic subtle studio IBL reflections
  const pmremGenerator = new THREE.PMREMGenerator(webglRenderer);
  pmremGenerator.compileEquirectangularShader();

  const rgbeLoader = new RGBELoader();
  const hdrPromise = new Promise((resolve) => {
    rgbeLoader.load(
      '/studio.hdr',
      (texture) => {
        const envRT = pmremGenerator.fromEquirectangular(texture);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.58;
        texture.dispose();
        pmremGenerator.dispose();
        resolve(true);
      },
      undefined,
      () => {
        // studio.hdr is optional; scene still renders cleanly with studio lights
        pmremGenerator.dispose();
        resolve(false);
      }
    );
  });

  return { scene, hdrPromise, lights: { hemiLight, keyLight, rimLight, deskLampLight } };
}

// Large furniture meshes (desk, chair, cabinets, shelves, monitor) that cast floor shadows.
// Small decorative props, high-poly headphones, leaves, and flat wall pegboards keep castShadow = false
// to drastically reduce shadow-map vertex & draw-call overhead.
const SHADOW_CASTER_MESHES = new Set([
  'Object_14', // Right drawer cabinet
  'Object_15', // Chair base/seat/headrest
  'Object_16', // Chair backrest
  'Object_19', // Left cabinet drawers
  'Object_20', // Left/Right drawer fronts
  'Object_21', // Left cabinet + lamp
  'Object_22', // Left tall cabinet body
  'Object_23', // Cabinet drawer fronts
  'Object_24', // Under-desk basket + drawers
  'Object_25', // Cabinet drawers
  'Object_30', // Desk top & panels
  'Object_31', // Desk body & frame
  'Object_32', // Right storage + cabinet
  'Object_33', // Chair backrest + center
  'Object_34', // Chair under-frame
  'Object_36', // Cabinet drawers
  'Object_37', // Left cabinet side panels
  'Object_38', // Right cabinet side panels
  'Object_39', // Drawer boxes
  'Object_40', // Left cabinet lower body
  'Object_41', // Shelves + cabinet parts
  'Object_42', // Shelves + desk legs
  'Object_48', // Structural pieces
  'Object_61', // Monitor stand
  'Object_63', // Monitor front bezel
  'Object_64', // Monitor housing
]);

export function loadOfficeModel(onProgress) {
  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  gltfLoader.setDRACOLoader(dracoLoader);

  return new Promise((resolve, reject) => {
    gltfLoader.load(
      '/office.glb',
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(MODEL_SCALE);
        model.position.set(0, 0, 0);

        let casterCount = 0;
        let nonCasterCount = 0;

        model.traverse((child) => {
          if (!child.isMesh) return;
          const shouldCast = SHADOW_CASTER_MESHES.has(child.name);
          child.castShadow = shouldCast;
          child.receiveShadow = true;

          if (shouldCast) casterCount++;
          else nonCasterCount++;

          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of mats) {
            if (!mat) continue;
            if (mat.map) {
              mat.map.anisotropy = 4;
            }
            mat.needsUpdate = true;
          }
        });

        console.info(
          `[SceneSetup] Selective shadows configured: ${casterCount} major furniture casters, ${nonCasterCount} small props excluded from castShadow.`
        );

        model.updateMatrixWorld(true);
        dracoLoader.dispose();
        resolve(model);
      },
      (xhr) => {
        if (onProgress) {
          // Estimate download progress when the server omits Content-Length.
          const ratio = xhr.total > 0 ? xhr.loaded / xhr.total : xhr.loaded / (xhr.loaded + 8 * 1024 * 1024);
          onProgress(Math.min(1, ratio));
        }
      },
      (err) => {
        dracoLoader.dispose();
        reject(err);
      }
    );
  });
}
