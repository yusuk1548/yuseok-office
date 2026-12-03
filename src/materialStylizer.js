import * as THREE from 'three';

/**
 * Curated architectural PBR material palette inspired by modern studio portfolios.
 */
function createMaterialPalette() {
  const mk = (params) =>
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      envMapIntensity: 0.85,
      ...params,
    });

  return {
    // 1. Desk Top & Frame: Refined dark charcoal / dark wood
    deskCharcoal: mk({
      name: 'DeskCharcoalWood',
      color: 0x2b2d30,
      roughness: 0.65,
      metalness: 0.05,
      envMapIntensity: 0.75,
    }),

    // 2. Cabinets & Drawers: Warm off-white / light gray
    cabinetOffWhite: mk({
      name: 'CabinetOffWhite',
      color: 0xe5e2dc,
      roughness: 0.58,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),

    // 3. Drawer Handles / Lamp Arms / Headphone Band / Monitor Stand: Brushed silver metal
    brushedSilver: mk({
      name: 'BrushedSilverMetal',
      color: 0xc8ccd2,
      roughness: 0.26,
      metalness: 0.86,
      envMapIntensity: 1.2,
    }),

    // 4. Office Chair Seat/Back/Headrest: Warm cognac brown leather
    chairCognacLeather: mk({
      name: 'ChairCognacLeather',
      color: 0x8c5a3c,
      roughness: 0.46,
      metalness: 0.04,
      envMapIntensity: 0.85,
    }),

    // 5. Office Chair Base / Frame / Armrests: Dark satin anodized metal
    chairDarkMetal: mk({
      name: 'ChairDarkMetal',
      color: 0x25272b,
      roughness: 0.34,
      metalness: 0.78,
      envMapIntensity: 1.1,
    }),

    // 6. Pegboard & Floating Wall Shelves: Warm walnut wood
    walnutWood: mk({
      name: 'WalnutWood',
      color: 0x8b6f54,
      roughness: 0.66,
      metalness: 0.02,
      envMapIntensity: 0.7,
    }),

    // 7. Plant Foliage (two botanical greens for natural visual depth)
    botanicalGreenDark: mk({
      name: 'BotanicalGreenDark',
      color: 0x366043,
      roughness: 0.62,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
    botanicalGreenMid: mk({
      name: 'BotanicalGreenMid',
      color: 0x427351,
      roughness: 0.58,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),

    // 8. Ceramic White Pot & Clean White Desk Accessories
    ceramicWhite: mk({
      name: 'CeramicWhite',
      color: 0xf3f1ec,
      roughness: 0.3,
      metalness: 0.02,
      envMapIntensity: 0.9,
    }),

    // 9. Potting Soil
    pottingSoil: mk({
      name: 'PottingSoil',
      color: 0x45372d,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.3,
    }),

    // 10. Matte Black (Lamp Shade, Headphones Cups, Monitor Housing, Desk Gadgets)
    matteBlack: mk({
      name: 'MatteBlackAccent',
      color: 0x202226,
      roughness: 0.38,
      metalness: 0.25,
      envMapIntensity: 0.95,
    }),

    // 11. Monitor Bezel Satin Obsidian
    monitorBezel: mk({
      name: 'MonitorBezelObsidian',
      color: 0x151619,
      roughness: 0.32,
      metalness: 0.18,
      envMapIntensity: 0.9,
    }),

    // 12. Warm Lamp Bulb Glow
    lampBulbWarm: mk({
      name: 'LampBulbWarm',
      color: 0xfff3dc,
      emissive: 0xffd596,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.0,
    }),

    // 13. Keyboard & Mouse Crisp Off-White
    peripheralWhite: mk({
      name: 'PeripheralWhite',
      color: 0xf0eee9,
      roughness: 0.38,
      metalness: 0.06,
      envMapIntensity: 0.85,
    }),

    // 14. Navy Accent (Mug, Notebook, File Binders)
    accentNavy: mk({
      name: 'AccentNavy',
      color: 0x2f435a,
      roughness: 0.48,
      metalness: 0.04,
      envMapIntensity: 0.75,
    }),

    // 15. Warm Beige Accent (Storage Box, Desk Bowl, Binders, Under-Desk Basket)
    accentBeige: mk({
      name: 'AccentBeige',
      color: 0xd8ccb8,
      roughness: 0.6,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),

    // 16. Soft Warm Taupe (Under-desk waste basket & subtle accessories)
    softTaupe: mk({
      name: 'SoftTaupe',
      color: 0xb7b0a4,
      roughness: 0.7,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
  };
}

/**
 * Pure single-object meshes that map 1:1 to a dedicated PBR material.
 */
const DIRECT_MESH_MAP = {
  // Headphones on left tall cabinet (silver headband + matte black ear cups)
  Object_2: 'brushedSilver',
  Object_3: 'brushedSilver',
  Object_4: 'matteBlack',
  Object_5: 'brushedSilver',
  Object_6: 'brushedSilver',
  Object_7: 'matteBlack',
  Object_8: 'brushedSilver',
  Object_9: 'matteBlack',
  Object_10: 'matteBlack',
  Object_62: 'matteBlack',

  // Wall Pegboards behind monitor (warm walnut wood)
  Object_11: 'walnutWood',
  Object_18: 'walnutWood',
  Object_52: 'walnutWood',
  Object_53: 'walnutWood',
  Object_54: 'walnutWood',

  // Hanging Pegboard Organizer Cup (right side of pegboard)
  Object_26: 'ceramicWhite',

  // Potted Plant on left tall cabinet
  Object_12: 'botanicalGreenDark',
  Object_13: 'botanicalGreenMid',
  Object_55: 'ceramicWhite', // Ceramic pot
  Object_43: 'pottingSoil', // Soil inside pot

  // Desk Lamp (left of desk): Matte black shade/base + brushed silver arm
  Object_17: 'matteBlack',
  Object_28: 'matteBlack',
  Object_50: 'brushedSilver',

  // Overhead Wall / Pendant Lamp
  Object_29: 'matteBlack',
  Object_47: 'brushedSilver',

  // Keyboard (crisp minimalist white)
  Object_35: 'peripheralWhite',

  // Desk Accessories (Right side)
  Object_27: 'accentBeige', // Round desk bowl / organizer
  Object_59: 'accentNavy', // Navy ceramic mug / cup
  Object_60: 'ceramicWhite', // Cream white cup / vessel
  Object_65: 'matteBlack', // Small black desk gadget
};

/**
 * Classifies a single triangle (by its world-space centroid in cm and parent mesh name)
 * into a PBR material key for multi-part meshes exported in combined chunks.
 */
function classifyTriangle(meshName, x, y, z) {
  // --- 1. Monitor + Monitor Stand (black material meshes Object_61, Object_63, Object_64) ---
  if (meshName === 'Object_61' || meshName === 'Object_63' || meshName === 'Object_64') {
    // Small black desk gadget on the far right (x > 45)
    if (x > 45) return 'matteBlack';
    // Monitor aluminum stand neck & foot (below bezel bottom y=87.4, narrow center x in [-7, 8])
    if (y < 87.3 || (meshName === 'Object_61' && y < 95.2 && Math.abs(x - 0.3) < 7.5)) {
      return 'brushedSilver';
    }
    return 'monitorBezel';
  }

  // --- 2. Office Chair (Object_15, Object_16, Object_33, Object_34, or any vertex in chair zone z > 29.2 & y < 120) ---
  const isChairMesh =
    meshName === 'Object_15' ||
    meshName === 'Object_16' ||
    meshName === 'Object_33' ||
    meshName === 'Object_34';

  if (isChairMesh || (z > 29.2 && y < 122 && x > -30 && x < 45)) {
    // 5-star base, casters, gas lift, tilt mechanism below seat cushion
    if (y < 38.0) return 'chairDarkMetal';

    // Seat cushion (y in [38.0, 45.6])
    if (y <= 45.6) {
      // Side armrest vertical brackets at outer edges
      if (x < -19.5 && z > 62) return 'chairDarkMetal';
      if (x > 28.0 && z < 44) return 'chairDarkMetal';
      return 'chairCognacLeather';
    }

    // Rear metal spine bracket behind upper backrest (Object_16 rear joint)
    if (y > 88.5 && y < 102.0 && z > 81.2 && x > 14.0 && x < 27.0) {
      return 'chairDarkMetal';
    }

    // Headrest mounting stem (thin neck between y=100.5 and 103.5 at back)
    if (y > 100.4 && y < 103.0 && z > 78.5 && x > 15.0 && x < 26.0) {
      return 'chairDarkMetal';
    }

    // Backrest & Headrest cushions (cognac brown leather)
    if (z >= 58.6 && x >= -5.2) {
      return 'chairCognacLeather';
    }

    // Armrests & brackets (left x < -5.2, right z < 58.6)
    return 'chairDarkMetal';
  }

  // --- 3. Overhead Lamp Area (y > 158, x in [8, 26]) ---
  if (y > 158 && x > 8 && x < 26) {
    if (z > 19.5) return 'matteBlack'; // Lamp shade head
    return 'brushedSilver'; // Mounting arm
  }

  // --- 4. Plant Foliage Overflow (left upper corner y > 125, x < -50) ---
  if (x < -50 && y > 126) {
    return 'botanicalGreenMid';
  }

  // --- 5. Pegboard Hanging Basket (x in [38, 57], y in [118, 140], z < -20) ---
  if (x > 38 && x < 57 && y > 118 && y < 140 && z < -20) {
    return 'ceramicWhite';
  }

  // --- 6. Right Wall Shelves & Binders / Books / Storage Boxes (x > 64.5, y >= 76) ---
  if (x > 64.5 && y >= 75.8) {
    // 3 Horizontal Floating Shelves (y ~ 97, 127.4, 157.8)
    const isShelfSlab =
      (y > 95.8 && y < 98.2) ||
      (y > 126.2 && y < 128.6) ||
      (y > 156.6 && y < 159.0);
    if (isShelfSlab) return 'walnutWood';

    // Storage boxes stacked on top of right cabinet (y in [75.8, 95.8])
    if (y < 95.8) {
      // Top box lid & bottom box lid -> crisp off-white; box bodies -> beige & navy
      if ((y > 91.5 && y < 94.5) || (y > 82.4 && y < 85.3)) return 'ceramicWhite';
      if (y >= 85.3) return 'accentNavy';
      return 'accentBeige';
    }

    // Shelf 1: 3 Vertical File Binders (y in [98, 124])
    if (y >= 98.0 && y < 125.0) {
      if (x < 78.5) return 'accentNavy'; // Left binder: navy
      if (x < 88.8) return 'accentBeige'; // Middle binder: warm beige
      return 'ceramicWhite'; // Right binder: crisp off-white
    }

    // Shelf 2: Stacked books / box (y in [128, 145])
    if (y >= 128.0 && y < 145.0) {
      return 'accentNavy';
    }

    return 'accentBeige';
  }

  // --- 7. Desk Surface Props (y >= 75.9, x in [-65, 65]) ---
  if (y >= 75.9 && x >= -65 && x <= 65) {
    // Desk lamp bulb & arms on left (x < -28, z < 6)
    if (x < -28 && z < 6) {
      // Glowing bulb right inside shade
      if (x > -43.5 && x < -35.5 && y > 113.5 && y < 121.0 && z > -5.5 && z < 2.5) {
        return 'lampBulbWarm';
      }
      // Articulated silver struts & joints
      if (y > 80 && y < 120) return 'brushedSilver';
      return 'matteBlack';
    }

    // Notebook / pad on left front of desk (x in [-59, -40], z > 3.5)
    if (x < -40 && z > 3.5) {
      // Subtle paper edge vs navy cover
      return y > 76.75 ? 'accentNavy' : 'ceramicWhite';
    }

    // Mouse / Trackpad right of keyboard (x in [25, 38], z > 2)
    if (x > 25 && x < 39 && z > 2 && y < 79) {
      return 'peripheralWhite';
    }

    // Round organizer / bowl back-right (x in [39, 62], z < -4)
    if (x > 39 && z < -4 && y < 88) {
      return 'accentBeige';
    }

    // Front-right mug / pen cup & pens (x > 52, z >= -7)
    if (x > 52) {
      return y > 84.5 ? 'brushedSilver' : 'accentNavy';
    }

    return 'ceramicWhite';
  }

  // --- 8. Left Tall Drawer Cabinet (x < -66.5, y < 116.5) ---
  if (x < -66.5 && y < 116.5) {
    // Side metal drawer runner rails & recessed top-pull silver trim
    if (meshName === 'Object_19' && z < 17.2) return 'brushedSilver';
    // Recessed drawer pull cutout strip at top of each drawer front
    const isLeftPullStrip =
      z > 17.2 &&
      z < 19.05 &&
      x > -99.5 &&
      x < -82.5 &&
      ((y > 14.5 && y < 18.2) ||
        (y > 29.8 && y < 33.5) ||
        (y > 45.2 && y < 48.8) ||
        (y > 60.5 && y < 64.2) ||
        (y > 70.8 && y < 74.2) ||
        (y > 90.8 && y < 94.2) ||
        (y > 100.8 && y < 104.2) ||
        (y > 110.8 && y < 114.3));
    if (isLeftPullStrip) return 'brushedSilver';
    // Cabinet feet at floor (y < 1.5)
    if (y < 1.2) return 'chairDarkMetal';
    return 'cabinetOffWhite';
  }

  // --- 9. Right Drawer Cabinet (x > 65.5, y < 76.2) ---
  if (x > 65.5 && y < 76.2) {
    // Metal drawer rails inside cabinet (thin vertical strips near x=68 or x=100)
    if (meshName === 'Object_14' && ((x > 67.5 && x < 68.8) || (x > 99.4 && x < 100.6)) && y < 74) {
      return 'brushedSilver';
    }
    // Recessed drawer pull trim on right cabinet fronts (z in [27.2, 28.95])
    const isRightPullStrip =
      z > 27.2 &&
      z < 28.95 &&
      x > 75.5 &&
      x < 92.5 &&
      ((y > 18.5 && y < 22.1) ||
        (y > 32.8 && y < 36.4) ||
        (y > 46.8 && y < 50.4) ||
        (y > 58.0 && y < 61.4) ||
        (y > 70.8 && y < 74.2));
    if (isRightPullStrip) return 'brushedSilver';
    // Base casters / feet at floor (y < 6.0)
    if (y < 6.0) return 'chairDarkMetal';
    return 'cabinetOffWhite';
  }

  // --- 10. Under-Desk Waste Basket / Stool (left under desk x in [-63.5, -32.5], y < 50, z > -4) ---
  if (x > -63.5 && x < -32.5 && y < 50.0 && z > -4.0) {
    // Metal rim rings on basket
    if (meshName === 'Object_24' && y > 16 && y < 36) return 'brushedSilver';
    return 'softTaupe';
  }

  // --- 11. Center Desk (x in [-66.5, 66.5], y <= 76.2) ---
  if (x >= -66.5 && x <= 66.5 && y <= 76.2) {
    // Desk Top Slab (y >= 74.0) -> Signature Dark Charcoal / Dark Wood (#2b2d30)
    if (y >= 74.0) return 'deskCharcoal';

    // Two wide under-desk front drawer panels (z > 26.8, y in [63.6, 74.0])
    if (y >= 63.6 && z > 26.8) {
      // Recessed center grip accents in brushed silver
      const isDeskDrawerPull =
        z < 28.95 &&
        y > 70.6 &&
        ((x > -40 && x < -25) || (x > 25 && x < 40));
      if (isDeskDrawerPull) return 'brushedSilver';
      return 'cabinetOffWhite';
    }

    // Desk frame, legs, and under-structure -> sleek matching dark charcoal
    return 'deskCharcoal';
  }

  // Fallback
  return 'cabinetOffWhite';
}

/**
 * Splits a multi-part BufferGeometry into material groups by reordering its index buffer.
 * Zero extra vertex copies, zero seams, and full PBR material fidelity per physical part.
 */
function applyGroupedMaterials(mesh, palette) {
  const geo = mesh.geometry;
  if (!geo || !geo.attributes.position) return;

  const posAttr = geo.attributes.position;
  const srcIndex = geo.index;
  const triCount = srcIndex ? srcIndex.count / 3 : posAttr.count / 3;
  if (triCount === 0) return;

  const worldMat = mesh.matrixWorld;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();

  // Map material key -> array of triangle indices [i0, i1, i2, ...]
  const buckets = new Map();

  for (let t = 0; t < triCount; t++) {
    const i0 = srcIndex ? srcIndex.getX(t * 3) : t * 3;
    const i1 = srcIndex ? srcIndex.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = srcIndex ? srcIndex.getX(t * 3 + 2) : t * 3 + 2;

    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(worldMat);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(worldMat);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(worldMat);

    const cx = (vA.x + vB.x + vC.x) / 3;
    const cy = (vA.y + vB.y + vC.y) / 3;
    const cz = (vA.z + vB.z + vC.z) / 3;

    const matKey = classifyTriangle(mesh.name, cx, cy, cz);
    let bucket = buckets.get(matKey);
    if (!bucket) {
      bucket = [];
      buckets.set(matKey, bucket);
    }
    bucket.push(i0, i1, i2);
  }

  // Fast path: if all triangles fell into a single material bucket
  if (buckets.size === 1) {
    const [onlyKey] = buckets.keys();
    mesh.material = palette[onlyKey];
    return;
  }

  // Rebuild index buffer grouped contiguously by material bucket
  const totalIndices = triCount * 3;
  const useUint32 = posAttr.count > 65535;
  const newIndexArray = useUint32
    ? new Uint32Array(totalIndices)
    : new Uint16Array(totalIndices);

  const materialList = [];
  geo.clearGroups();

  let offset = 0;
  let matIdx = 0;
  for (const [matKey, indices] of buckets.entries()) {
    newIndexArray.set(indices, offset);
    geo.addGroup(offset, indices.length, matIdx);
    materialList.push(palette[matKey]);
    offset += indices.length;
    matIdx += 1;
  }

  geo.setIndex(new THREE.BufferAttribute(newIndexArray, 1));
  mesh.material = materialList;
}

/**
 * Applies curated PBR materials across all 64 meshes and sub-parts of office.glb.
 * Must be called AFTER detectMonitorScreen(model) and model.updateMatrixWorld(true).
 */
export function applyOfficeMaterials(modelRoot) {
  modelRoot.updateMatrixWorld(true);
  const palette = createMaterialPalette();

  let directCount = 0;
  let groupedCount = 0;

  modelRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;

    const directKey = DIRECT_MESH_MAP[child.name];
    if (directKey && palette[directKey]) {
      child.material = palette[directKey];
      directCount += 1;
    } else {
      applyGroupedMaterials(child, palette);
      groupedCount += 1;
    }
  });

  console.info(
    `[MaterialStylizer] Applied PBR materials (${directCount} direct meshes, ${groupedCount} multi-part grouped meshes).`
  );

  return palette;
}
