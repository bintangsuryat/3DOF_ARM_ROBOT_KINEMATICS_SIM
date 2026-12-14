import * as THREE from 'three';
import { RobotLinkParams } from '../kinematics/kinematicsEngine';
import { RobotMaterialLibrary } from './materials';

export interface RobotRig {
  root: THREE.Group;
  joint1Group: THREE.Group;
  joint2Group: THREE.Group;
  joint3Group: THREE.Group;
  tcpGroup: THREE.Group;
  dhTriads: THREE.Group[];
  tcpTriad: THREE.Group;
  rebuildGeometry: (links: RobotLinkParams) => void;
  dispose: () => void;
}

/**
 * Creates a crisp 3D RGB coordinate axis triad (X=Red, Y=Green, Z=Blue).
 */
export function createCoordinateTriad(length = 0.09, radius = 0.0035): THREE.Group {
  const triad = new THREE.Group();

  const shaftGeo = new THREE.CylinderGeometry(radius, radius, length, 10);
  const coneGeo = new THREE.ConeGeometry(radius * 2.4, length * 0.24, 12);

  const makeAxis = (colorHex: number, rotAxis: 'x' | 'y' | 'z', rotAngle: number) => {
    const axisGroup = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.38,
      metalness: 0.2,
    });
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.position.y = length / 2;
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.y = length + length * 0.12;
    axisGroup.add(shaft, cone);
    if (rotAxis === 'x') axisGroup.rotation.x = rotAngle;
    if (rotAxis === 'z') axisGroup.rotation.z = rotAngle;
    return axisGroup;
  };

  // Cylinder default is +Y; rotate -PI/2 around Z for +X, keep +Y, rotate +PI/2 around X for +Z
  triad.add(makeAxis(0xdc2626, 'z', -Math.PI / 2)); // +X Red
  triad.add(makeAxis(0x16a34a, 'y', 0));            // +Y Green
  triad.add(makeAxis(0x2563eb, 'x', Math.PI / 2));  // +Z Blue

  return triad;
}

/**
 * Builds an ExtrudeGeometry tapered structural arm link along +X from 0 to `length`.
 */
function createTaperedLinkGeometry(
  length: number,
  rStart: number,
  rEnd: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const safeLen = Math.max(length, 0.08);
  shape.absarc(0, 0, rStart, Math.PI / 2, (3 * Math.PI) / 2, false);
  shape.lineTo(safeLen, -rEnd);
  shape.absarc(safeLen, 0, rEnd, -Math.PI / 2, Math.PI / 2, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 18,
  });

  // Center thickness along Y and keep arm profile in X-Z plane (extrude depth along local Y)
  geo.rotateX(Math.PI / 2);
  geo.translate(0, thickness / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a composite multi-part procedural 3-DOF Articulated Robot Arm (Z-up robotics convention).
 */
export function buildArticulatedRobotRig(
  initialLinks: RobotLinkParams,
  materials: RobotMaterialLibrary
): RobotRig {
  const root = new THREE.Group();
  const disposableGeos: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  const enableShadows = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  };

  // --- 0. Static Pedestal Base (flush at z = 0) ---
  const baseGroup = new THREE.Group();
  root.add(baseGroup);

  // LatheGeometry chamfered mounting flange
  const flangePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.115, 0.012),
    new THREE.Vector2(0.104, 0.022),
    new THREE.Vector2(0.082, 0.022),
    new THREE.Vector2(0.074, 0.048),
    new THREE.Vector2(0, 0.048),
  ];
  const flangeGeo = trackGeo(new THREE.LatheGeometry(flangePts, 36));
  flangeGeo.rotateX(Math.PI / 2); // Lathe is Y-up -> rotate to Z-up
  const flangeMesh = new THREE.Mesh(flangeGeo, materials.castPedestal);
  baseGroup.add(flangeMesh);

  // 8 perimeter hex mounting bolts via InstancedMesh
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 6));
  boltGeo.rotateX(Math.PI / 2);
  const boltCount = 8;
  const boltsInstanced = new THREE.InstancedMesh(boltGeo, materials.polishedChrome, boltCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.098, Math.sin(a) * 0.098, 0.018);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    boltsInstanced.setMatrixAt(i, dummy.matrix);
  }
  boltsInstanced.instanceMatrix.needsUpdate = true;
  boltsInstanced.computeBoundingSphere();
  baseGroup.add(boltsInstanced);

  // Matte polymer rotary dust seal
  const sealGeo = trackGeo(new THREE.CylinderGeometry(0.076, 0.078, 0.014, 32));
  sealGeo.rotateX(Math.PI / 2);
  const sealMesh = new THREE.Mesh(sealGeo, materials.mattePolymer);
  sealMesh.position.z = 0.054;
  baseGroup.add(sealMesh);

  // --- 1. Joint 1 (Base Yaw around Z) ---
  const joint1Group = new THREE.Group();
  root.add(joint1Group);

  const turretGroup = new THREE.Group();
  joint1Group.add(turretGroup);

  // --- 2. Joint 2 (Shoulder Pitch around -Y) ---
  const joint2Group = new THREE.Group();
  joint1Group.add(joint2Group);

  // --- 3. Joint 3 (Elbow Pitch around -Y) ---
  const joint3Group = new THREE.Group();
  joint2Group.add(joint3Group);

  // --- 4. TCP / End-Effector ---
  const tcpGroup = new THREE.Group();
  joint3Group.add(tcpGroup);

  // Build TCP End-Effector (flange + collar + optical stylus + RGB triad)
  const flangeCapGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.018, 24));
  flangeCapGeo.rotateZ(-Math.PI / 2);
  const flangeCap = new THREE.Mesh(flangeCapGeo, materials.mattePolymer);
  flangeCap.position.x = -0.008;

  const stylusBodyGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.026, 20));
  stylusBodyGeo.rotateZ(-Math.PI / 2);
  const stylusBody = new THREE.Mesh(stylusBodyGeo, materials.cobaltAnodized);
  stylusBody.position.x = 0.012;

  const stylusTipGeo = trackGeo(new THREE.ConeGeometry(0.009, 0.028, 20));
  stylusTipGeo.rotateZ(-Math.PI / 2);
  const stylusTip = new THREE.Mesh(stylusTipGeo, materials.polishedChrome);
  stylusTip.position.x = 0.036;

  const tcpTriad = createCoordinateTriad(0.095, 0.0032);
  tcpTriad.position.set(0, 0, 0);

  tcpGroup.add(flangeCap, stylusBody, stylusTip, tcpTriad);
  enableShadows(tcpGroup);

  // DH Joint Triads (optional educational overlay)
  const triad0 = createCoordinateTriad(0.11, 0.003);
  const triad1 = createCoordinateTriad(0.085, 0.0028);
  const triad2 = createCoordinateTriad(0.08, 0.0026);
  const triad3 = createCoordinateTriad(0.08, 0.0026);
  root.add(triad0);
  joint1Group.add(triad1);
  joint2Group.add(triad2);
  joint3Group.add(triad3);
  const dhTriads = [triad0, triad1, triad2, triad3];
  dhTriads.forEach((t) => {
    t.visible = false;
  });

  // Helper to clear dynamic link meshes on DH dimension change
  const dynamicGeos: THREE.BufferGeometry[] = [];
  const clearGroupChildren = (grp: THREE.Group, preserve?: THREE.Object3D[]) => {
    for (let i = grp.children.length - 1; i >= 0; i--) {
      const child = grp.children[i];
      if (preserve && preserve.includes(child)) continue;
      grp.remove(child);
    }
  };

  const rebuildGeometry = (links: RobotLinkParams) => {
    while (dynamicGeos.length > 0) {
      dynamicGeos.pop()?.dispose();
    }

    const { d1, a2, a3 } = links;
    const trackDyn = <T extends THREE.BufferGeometry>(g: T): T => {
      dynamicGeos.push(g);
      return g;
    };

    // --- Rebuild Joint 1 Turret (height d1) ---
    clearGroupChildren(turretGroup);
    const columnHeight = Math.max(d1 - 0.06, 0.06);

    const waistDrumGeo = trackDyn(new THREE.CylinderGeometry(0.068, 0.072, columnHeight * 0.65, 32));
    waistDrumGeo.rotateX(Math.PI / 2);
    const waistDrum = new THREE.Mesh(waistDrumGeo, materials.brushedAluminum);
    waistDrum.position.z = 0.06 + columnHeight * 0.32;

    const waistCobaltBandGeo = trackDyn(new THREE.CylinderGeometry(0.0705, 0.0705, 0.022, 32));
    waistCobaltBandGeo.rotateX(Math.PI / 2);
    const waistCobaltBand = new THREE.Mesh(waistCobaltBandGeo, materials.cobaltAnodized);
    waistCobaltBand.position.z = 0.072;

    // Shoulder Fork Yoke reaching up to z = d1
    const yokeGeo = trackDyn(new THREE.BoxGeometry(0.085, 0.112, Math.max(columnHeight * 0.45, 0.05)));
    const yoke = new THREE.Mesh(yokeGeo, materials.castPedestal);
    yoke.position.z = d1 - 0.018;

    // Shoulder Actuator Barrel (along Y axis)
    const shoulderHousingGeo = trackDyn(new THREE.CylinderGeometry(0.052, 0.052, 0.128, 32));
    const shoulderHousing = new THREE.Mesh(shoulderHousingGeo, materials.mattePolymer);
    shoulderHousing.position.z = d1;

    const shoulderCapGeo = trackDyn(new THREE.CylinderGeometry(0.044, 0.044, 0.136, 28));
    const shoulderCap = new THREE.Mesh(shoulderCapGeo, materials.cobaltAnodized);
    shoulderCap.position.z = d1;

    const shoulderEndBoltsGeo = trackDyn(new THREE.CylinderGeometry(0.018, 0.018, 0.142, 16));
    const shoulderEndBolts = new THREE.Mesh(shoulderEndBoltsGeo, materials.polishedChrome);
    shoulderEndBolts.position.z = d1;

    turretGroup.add(
      waistDrum,
      waistCobaltBand,
      yoke,
      shoulderHousing,
      shoulderCap,
      shoulderEndBolts
    );
    enableShadows(turretGroup);

    // Position Joint 2 at (0, 0, d1)
    joint2Group.position.set(0, 0, d1);
    triad1.position.set(0, 0, d1);
    triad1.rotation.set(Math.PI / 2, 0, 0);

    // --- Rebuild Joint 2 Upper Arm Link (length a2 along +X) ---
    clearGroupChildren(joint2Group, [joint3Group, triad2]);

    const upperArmMainGeo = trackDyn(createTaperedLinkGeometry(a2, 0.044, 0.036, 0.048));
    const upperArmMain = new THREE.Mesh(upperArmMainGeo, materials.brushedAluminum);

    // Recessed cyan/cobalt spine rib along top/sides
    const ribLen = Math.max(a2 - 0.08, 0.06);
    const upperRibGeo = trackDyn(new THREE.BoxGeometry(ribLen, 0.054, 0.022));
    const upperRib = new THREE.Mesh(upperRibGeo, materials.cyanAccent);
    upperRib.position.set(a2 / 2, 0, 0);

    // Conduit tube arching subtly along upper arm
    const conduitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.032, 0.02),
      new THREE.Vector3(a2 * 0.5, 0.038, 0.034),
      new THREE.Vector3(a2 - 0.04, 0.028, 0.016),
    ]);
    const conduitGeo = trackDyn(new THREE.TubeGeometry(conduitCurve, 18, 0.0055, 8, false));
    const conduitMesh = new THREE.Mesh(conduitGeo, materials.mattePolymer);

    // Elbow Actuator Drum at x = a2
    const elbowDrumGeo = trackDyn(new THREE.CylinderGeometry(0.04, 0.04, 0.092, 28));
    const elbowDrum = new THREE.Mesh(elbowDrumGeo, materials.mattePolymer);
    elbowDrum.position.set(a2, 0, 0);

    const elbowCapGeo = trackDyn(new THREE.CylinderGeometry(0.033, 0.033, 0.1, 24));
    const elbowCap = new THREE.Mesh(elbowCapGeo, materials.cobaltAnodized);
    elbowCap.position.set(a2, 0, 0);

    joint2Group.add(upperArmMain, upperRib, conduitMesh, elbowDrum, elbowCap);
    enableShadows(joint2Group);

    // Position Joint 3 at (a2, 0, 0)
    joint3Group.position.set(a2, 0, 0);
    triad2.position.set(0, 0, 0);

    // --- Rebuild Joint 3 Forearm Link (length a3 along +X) ---
    clearGroupChildren(joint3Group, [tcpGroup, triad3]);

    const forearmGeo = trackDyn(createTaperedLinkGeometry(a3, 0.034, 0.024, 0.038));
    const forearmMesh = new THREE.Mesh(forearmGeo, materials.brushedAluminum);

    const forearmStripeLen = Math.max(a3 - 0.07, 0.05);
    const forearmStripeGeo = trackDyn(new THREE.BoxGeometry(forearmStripeLen, 0.042, 0.014));
    const forearmStripe = new THREE.Mesh(forearmStripeGeo, materials.cobaltAnodized);
    forearmStripe.position.set(a3 / 2, 0, 0);

    const wristRingGeo = trackDyn(new THREE.CylinderGeometry(0.026, 0.028, 0.022, 24));
    wristRingGeo.rotateZ(-Math.PI / 2);
    const wristRing = new THREE.Mesh(wristRingGeo, materials.castPedestal);
    wristRing.position.set(a3 - 0.018, 0, 0);

    joint3Group.add(forearmMesh, forearmStripe, wristRing);
    enableShadows(joint3Group);

    // Position TCP at (a3, 0, 0)
    tcpGroup.position.set(a3, 0, 0);
    triad3.position.set(a3, 0, 0);
  };

  rebuildGeometry(initialLinks);

  return {
    root,
    joint1Group,
    joint2Group,
    joint3Group,
    tcpGroup,
    dhTriads,
    tcpTriad,
    rebuildGeometry,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      dynamicGeos.forEach((g) => g.dispose());
      dhTriads.forEach((t) => {
        t.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material && !Array.isArray(m.material)) m.material.dispose();
        });
      });
    },
  };
}
