import * as THREE from 'three';

/**
 * Automatically analyzes the loaded office.glb scene graph to locate
 * the central flat black monitor screen panel and its outer front glass plane.
 *
 * Returns exact world-space center, width, height, orthonormal basis
 * (right, up, normal), orientation quaternion, and a Z-fighting-free front offset.
 */
export function detectMonitorScreen(modelRoot) {
  modelRoot.updateMatrixWorld(true);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const triNormal = new THREE.Vector3();

  // Coplanar front-facing dark surface clusters
  const clusters = [];

  modelRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isDarkScreenMaterial = mats.some((mat) => {
      if (!mat) return false;
      if (mat.map) return false; // screen panel is untextured black
      if (!mat.color) return false;
      const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
      return lum < 0.08;
    });

    if (!isDarkScreenMaterial) return;

    const posAttr = obj.geometry.attributes.position;
    if (!posAttr) return;
    const indexAttr = obj.geometry.index;
    const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;
    const worldMat = obj.matrixWorld;

    for (let t = 0; t < triCount; t++) {
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(posAttr, i0).applyMatrix4(worldMat);
      vB.fromBufferAttribute(posAttr, i1).applyMatrix4(worldMat);
      vC.fromBufferAttribute(posAttr, i2).applyMatrix4(worldMat);

      ab.subVectors(vB, vA);
      ac.subVectors(vC, vA);
      cross.crossVectors(ab, ac);
      const area = cross.length() * 0.5;

      // Ignore tiny bevel/stand/mouse triangles (scaled to cm, screen tris are > 200 cm^2)
      if (area < 100) continue;

      triNormal.copy(cross).normalize();

      // Must face roughly toward the viewer (+Z)
      if (triNormal.z < 0.75) continue;

      const planeD = triNormal.dot(vA);

      // Cluster by mesh + coplanar normal + plane offset
      let targetCluster = clusters.find(
        (c) =>
          c.meshName === obj.name &&
          c.normal.dot(triNormal) > 0.999 &&
          Math.abs(c.planeD - planeD) < 0.02
      );

      if (!targetCluster) {
        targetCluster = {
          meshName: obj.name,
          mesh: obj,
          normal: triNormal.clone(),
          planeD,
          area: 0,
          triCount: 0,
          points: [],
        };
        clusters.push(targetCluster);
      }

      targetCluster.area += area;
      targetCluster.triCount += 1;
      targetCluster.points.push(vA.clone(), vB.clone(), vC.clone());
    }
  });

  if (clusters.length === 0) {
    throw new Error('Could not detect front-facing black monitor screen in office.glb');
  }

  // Evaluate exact screen-plane bounding rectangles for every coplanar cluster
  const worldUp = new THREE.Vector3(0, 1, 0);
  const candidates = clusters
    .map((cluster) => {
      const normal = cluster.normal.clone().normalize();
      const right = new THREE.Vector3().crossVectors(worldUp, normal).normalize();
      const up = new THREE.Vector3().crossVectors(normal, right).normalize();

      let minR = Infinity;
      let maxR = -Infinity;
      let minU = Infinity;
      let maxU = -Infinity;
      let sumN = 0;

      for (const pt of cluster.points) {
        const r = pt.dot(right);
        const u = pt.dot(up);
        const n = pt.dot(normal);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        sumN += n;
      }

      const width = maxR - minR;
      const height = maxU - minU;
      const aspect = width / Math.max(height, 1e-5);
      const avgN = sumN / cluster.points.length;

      const center = new THREE.Vector3()
        .addScaledVector(right, (minR + maxR) * 0.5)
        .addScaledVector(up, (minU + maxU) * 0.5)
        .addScaledVector(normal, avgN);

      const basisMatrix = new THREE.Matrix4().makeBasis(right, up, normal);
      const quaternion = new THREE.Quaternion().setFromRotationMatrix(basisMatrix);

      return {
        ...cluster,
        center,
        width,
        height,
        aspect,
        normal,
        right,
        up,
        quaternion,
        avgN,
      };
    })
    // Landscape monitor screen proportions (e.g. 16:9 / 16:10 / 21:9)
    .filter((c) => c.width > 30 && c.height > 18 && c.aspect > 1.3 && c.aspect < 2.6);

  if (candidates.length === 0) {
    throw new Error('No landscape monitor screen candidates found in office.glb');
  }

  // Sort by width ascending:
  // In office.glb, Object_64 contains the exact inner active LCD panel (59.17 x 33.07 cm)
  // while Object_63 / Object_64 outer glass covers the full bezel front (61.75 x 35.36 cm).
  candidates.sort((a, b) => a.width - b.width);

  const innerScreen = candidates[0];
  const outerGlass = candidates.reduce((best, c) => (c.avgN > best.avgN ? c : best), candidates[0]);

  // Distance from innerScreen plane to the outermost front glass along normal
  const glassAhead = Math.max(0, outerGlass.avgN - innerScreen.avgN);

  // Place CSS3D + cutout slightly in front of the outermost glass (0.12 cm = 1.2 mm)
  // to eliminate any Z-fighting or clipping with the monitor glass mesh.
  const zOffset = glassAhead + 0.12;
  const frontOffsetCenter = innerScreen.center
    .clone()
    .addScaledVector(innerScreen.normal, zOffset);

  console.info('[MonitorDetector] Detected monitor screen:', {
    innerMesh: innerScreen.meshName,
    outerGlassMesh: outerGlass.meshName,
    widthCm: +innerScreen.width.toFixed(2),
    heightCm: +innerScreen.height.toFixed(2),
    aspect: +innerScreen.aspect.toFixed(4),
    center: innerScreen.center.toArray().map((v) => +v.toFixed(2)),
    normal: innerScreen.normal.toArray().map((v) => +v.toFixed(4)),
    zOffsetCm: +zOffset.toFixed(3),
  });

  return {
    center: innerScreen.center,
    frontOffsetCenter,
    width: innerScreen.width,
    height: innerScreen.height,
    outerWidth: outerGlass.width,
    outerHeight: outerGlass.height,
    aspect: innerScreen.aspect,
    normal: innerScreen.normal,
    right: innerScreen.right,
    up: innerScreen.up,
    quaternion: innerScreen.quaternion,
    meshName: innerScreen.meshName,
  };
}
