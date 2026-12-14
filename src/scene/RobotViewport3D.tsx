import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  JointAngles,
  RobotLinkParams,
  TrajectoryConfig,
  Vec3,
  sampleTrajectoryCurve,
} from '../kinematics/kinematicsEngine';
import { createRobotMaterials, createTextSprite } from './materials';
import { buildArticulatedRobotRig, RobotRig } from './robotMeshBuilder';

export type CameraPresetId = 'iso' | 'top' | 'side' | 'front';

export interface SceneLiveData {
  q: JointAngles;
  tcp: Vec3;
  target: Vec3;
  reachable: boolean;
  trailResetToken: number;
}

interface RobotViewport3DProps {
  links: RobotLinkParams;
  trajectory: TrajectoryConfig;
  liveDataRef: React.MutableRefObject<SceneLiveData>;
  showWorkspace: boolean;
  showDhFrames: boolean;
  showTrail: boolean;
  isManualMode: boolean;
  onManualTargetDrag: (nextTarget: Vec3) => void;
  onToggleWorkspace: () => void;
  onToggleDhFrames: () => void;
  onToggleTrail: () => void;
}

const MAX_TRAIL_POINTS = 480;

// Pre-allocated scratch helpers outside animation loop (Zero GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _intersectPt = new THREE.Vector3();

function getPresetPose(preset: CameraPresetId): { pos: [number, number, number]; target: [number, number, number] } {
  switch (preset) {
    case 'top':
      return { pos: [0.22, 1.65, 0.02], target: [0.22, 0.16, 0] };
    case 'side':
      return { pos: [0.22, 0.34, 1.55], target: [0.22, 0.24, 0] };
    case 'front':
      return { pos: [1.65, 0.38, 0.0], target: [0.18, 0.24, 0] };
    case 'iso':
    default:
      // Classic MATLAB 3D isometric viewpoint looking across X/Y/Z
      return { pos: [1.08, 0.88, 1.02], target: [0.22, 0.22, 0.0] };
  }
}

function buildMatlabBoundingBox(maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();

  // Calibrated workspace box in Robotics Z-up coords:
  // X in [-0.6, 0.8], Y in [-0.6, 0.6], Z in [0.0, 0.8]
  const xMin = -0.6;
  const xMax = 0.8;
  const yMin = -0.6;
  const yMax = 0.6;
  const zMin = 0.0;
  const zMax = 0.8;

  // Crisp studio floor plate slightly below z = 0 to prevent Z-fighting
  const floorGeo = new THREE.PlaneGeometry(xMax - xMin + 0.12, yMax - yMin + 0.12);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set((xMin + xMax) / 2, (yMin + yMax) / 2, -0.002);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Subtle grid lines on floor (z = 0), back-left wall (y = yMax), back-right wall (x = xMin)
  const majorPts: number[] = [];
  const minorPts: number[] = [];

  const pushSeg = (arr: number[], x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    arr.push(x1, y1, z1, x2, y2, z2);
  };

  // Floor XY grid (step 0.2)
  for (let x = -0.6; x <= 0.801; x += 0.2) {
    const xr = Math.round(x * 10) / 10;
    const target = Math.abs(xr) < 1e-6 ? majorPts : minorPts;
    pushSeg(target, xr, yMin, 0, xr, yMax, 0);
    // Back wall (y = yMax) vertical Z lines
    pushSeg(minorPts, xr, yMax, zMin, xr, yMax, zMax);
  }
  for (let y = -0.6; y <= 0.601; y += 0.2) {
    const yr = Math.round(y * 10) / 10;
    const target = Math.abs(yr) < 1e-6 ? majorPts : minorPts;
    pushSeg(target, xMin, yr, 0, xMax, yr, 0);
    // Side wall (x = xMin) vertical Z lines
    pushSeg(minorPts, xMin, yr, zMin, xMin, yr, zMax);
  }
  for (let z = 0.0; z <= 0.801; z += 0.2) {
    const zr = Math.round(z * 10) / 10;
    pushSeg(minorPts, xMin, yMax, zr, xMax, yMax, zr);
    pushSeg(minorPts, xMin, yMin, zr, xMin, yMax, zr);
  }

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
  const minorLines = new THREE.LineSegments(
    minorGeo,
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.9 })
  );
  group.add(minorLines);

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
  const majorLines = new THREE.LineSegments(
    majorGeo,
    new THREE.LineBasicMaterial({ color: 0xcbd5e1 })
  );
  group.add(majorLines);

  // Outer MATLAB-style frame border
  const borderPts: number[] = [];
  pushSeg(borderPts, xMin, yMin, 0, xMax, yMin, 0);
  pushSeg(borderPts, xMax, yMin, 0, xMax, yMax, 0);
  pushSeg(borderPts, xMax, yMax, 0, xMin, yMax, 0);
  pushSeg(borderPts, xMin, yMax, 0, xMin, yMin, 0);
  pushSeg(borderPts, xMin, yMin, 0, xMin, yMin, zMax);
  pushSeg(borderPts, xMin, yMax, 0, xMin, yMax, zMax);
  pushSeg(borderPts, xMax, yMax, 0, xMax, yMax, zMax);
  pushSeg(borderPts, xMin, yMin, zMax, xMin, yMax, zMax);
  pushSeg(borderPts, xMin, yMax, zMax, xMax, yMax, zMax);

  const borderGeo = new THREE.BufferGeometry();
  borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(borderPts, 3));
  group.add(
    new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: 0x94a3b8 }))
  );

  // Tick labels along X, Y, Z edges
  for (let x = -0.4; x <= 0.801; x += 0.2) {
    const val = Math.round(x * 10) / 10;
    const sp = createTextSprite(val.toFixed(1), maxAnisotropy, {
      color: '#64748b',
      fontSize: 28,
      scale: 0.085,
    });
    sp.position.set(val, yMin - 0.06, 0.0);
    group.add(sp);
  }
  const xTitle = createTextSprite('X [m]', maxAnisotropy, {
    color: '#0f172a',
    fontSize: 32,
    scale: 0.11,
  });
  xTitle.position.set(0.1, yMin - 0.14, 0.0);
  group.add(xTitle);

  for (let y = -0.4; y <= 0.601; y += 0.2) {
    const val = Math.round(y * 10) / 10;
    const sp = createTextSprite(val.toFixed(1), maxAnisotropy, {
      color: '#64748b',
      fontSize: 28,
      scale: 0.085,
    });
    sp.position.set(xMax + 0.07, val, 0.0);
    group.add(sp);
  }
  const yTitle = createTextSprite('Y [m]', maxAnisotropy, {
    color: '#0f172a',
    fontSize: 32,
    scale: 0.11,
  });
  yTitle.position.set(xMax + 0.16, 0.0, 0.0);
  group.add(yTitle);

  for (let z = 0.0; z <= 0.801; z += 0.2) {
    const val = Math.round(z * 10) / 10;
    const sp = createTextSprite(val.toFixed(1), maxAnisotropy, {
      color: '#64748b',
      fontSize: 28,
      scale: 0.085,
    });
    sp.position.set(xMin - 0.06, yMin - 0.05, val);
    group.add(sp);
  }
  const zTitle = createTextSprite('Z [m]', maxAnisotropy, {
    color: '#0f172a',
    fontSize: 32,
    scale: 0.11,
  });
  zTitle.position.set(xMin - 0.13, yMin - 0.08, 0.42);
  group.add(zTitle);

  return group;
}

export const RobotViewport3D: React.FC<RobotViewport3DProps> = ({
  links,
  trajectory,
  liveDataRef,
  showWorkspace,
  showDhFrames,
  showTrail,
  isManualMode,
  onManualTargetDrag,
  onToggleWorkspace,
  onToggleDhFrames,
  onToggleTrail,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('iso');

  // Mutable refs accessed inside rAF without recreating WebGL scene
  const rigRef = useRef<RobotRig | null>(null);
  const refLineRef = useRef<THREE.Line | null>(null);
  const trailLineRef = useRef<THREE.Line | null>(null);
  const trailPositionsRef = useRef<Float32Array>(new Float32Array(MAX_TRAIL_POINTS * 3));
  const trailCountRef = useRef<number>(0);
  const lastTrailTokenRef = useRef<number>(0);
  const lastTrailPtRef = useRef<Vec3>([999, 999, 999]);

  const workspaceMeshRef = useRef<THREE.Mesh | null>(null);
  const targetMarkerRef = useRef<THREE.Mesh | null>(null);
  const dropLineRef = useRef<THREE.Line | null>(null);
  const cameraTransitionRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });

  const isManualModeRef = useRef(isManualMode);
  isManualModeRef.current = isManualMode;
  const onManualDragRef = useRef(onManualTargetDrag);
  onManualDragRef.current = onManualTargetDrag;

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.Fog(0xf8fafc, 3.2, 6.8);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 25);
    const isoPose = getPresetPose('iso');
    camera.position.set(...isoPose.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...isoPose.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.45;
    controls.maxDistance = 3.8;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });

    // Studio 3-Point Lighting Rig (warm key + cool hemisphere + crisp rim)
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0xcbd5e1, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ed, 1.55);
    keyLight.position.set(1.6, 2.4, 1.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 6.5;
    keyLight.shadow.camera.left = -1.1;
    keyLight.shadow.camera.right = 1.1;
    keyLight.shadow.camera.top = 1.1;
    keyLight.shadow.camera.bottom = -1.1;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-1.5, 1.4, -1.5);
    scene.add(rimLight);

    // Robotics World Root (Z-up robotics mapped cleanly to Three.js Y-up via Rx(-PI/2))
    const roboticsWorld = new THREE.Group();
    roboticsWorld.rotation.x = -Math.PI / 2;
    scene.add(roboticsWorld);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const materials = createRobotMaterials(maxAnisotropy);

    // Contact shadow under pedestal at z = 0.001
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      materials.contactShadow
    );
    shadowPlane.position.set(0, 0, 0.001);
    roboticsWorld.add(shadowPlane);

    // MATLAB-style 3D Coordinate Bounding Box
    const coordBox = buildMatlabBoundingBox(maxAnisotropy);
    roboticsWorld.add(coordBox);

    // Composite 3-DOF Articulated Robot Arm
    const rig = buildArticulatedRobotRig(links, materials);
    rigRef.current = rig;
    roboticsWorld.add(rig.root);

    // Reachable Workspace Envelope Sphere
    const wsGeo = new THREE.SphereGeometry(links.a2 + links.a3, 28, 18);
    const wsMesh = new THREE.Mesh(wsGeo, materials.workspaceWire);
    wsMesh.position.set(0, 0, links.d1);
    wsMesh.visible = showWorkspace;
    workspaceMeshRef.current = wsMesh;
    roboticsWorld.add(wsMesh);

    // Dashed Reference Trajectory Curve
    const refGeo = new THREE.BufferGeometry();
    const refMat = new THREE.LineDashedMaterial({
      color: 0x334155,
      dashSize: 0.018,
      gapSize: 0.011,
      transparent: true,
      opacity: 0.78,
    });
    const refLine = new THREE.Line(refGeo, refMat);
    refLineRef.current = refLine;
    roboticsWorld.add(refLine);

    // Solid Actual TCP Trail (pre-allocated Float32Array, zero GC)
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(trailPositionsRef.current, 3)
    );
    trailGeo.setDrawRange(0, 0);
    const trailMat = new THREE.LineBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.92,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.frustumCulled = false;
    trailLineRef.current = trailLine;
    roboticsWorld.add(trailLine);

    // Target Sphere Marker + Vertical Drop Line to XY plane
    const targetSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 20, 20),
      materials.targetSphere
    );
    targetMarkerRef.current = targetSphere;
    roboticsWorld.add(targetSphere);

    const dropGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    const dropLine = new THREE.Line(
      dropGeo,
      new THREE.LineDashedMaterial({
        color: 0xdc2626,
        dashSize: 0.012,
        gapSize: 0.008,
        transparent: true,
        opacity: 0.6,
      })
    );
    dropLineRef.current = dropLine;
    roboticsWorld.add(dropLine);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // --- Interactive 3D Target Dragging (Manual Mode) ---
    let isDraggingTarget = false;
    const onPointerDown = (e: PointerEvent) => {
      if (!isManualModeRef.current || !targetMarkerRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObject(targetMarkerRef.current, false);
      if (hits.length > 0) {
        isDraggingTarget = true;
        controls.enabled = false;
        const currentZ = liveDataRef.current.target[2];
        // Horizontal drag plane at Y_three = currentZ
        _dragPlane.set(new THREE.Vector3(0, 1, 0), -currentZ);
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isManualModeRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      if (isDraggingTarget) {
        if (_raycaster.ray.intersectPlane(_dragPlane, _intersectPt)) {
          // Convert Three.js (x, y_up, z) back to Robotics (X=x, Y=-z, Z=y_up)
          const rx = THREE.MathUtils.clamp(_intersectPt.x, -0.65, 0.75);
          const ry = THREE.MathUtils.clamp(-_intersectPt.z, -0.65, 0.65);
          const rz = liveDataRef.current.target[2];
          onManualDragRef.current([rx, ry, rz]);
        }
      } else if (targetMarkerRef.current) {
        const hits = _raycaster.intersectObject(targetMarkerRef.current, false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'grab' : 'default';
      }
    };

    const onPointerUp = () => {
      if (isDraggingTarget) {
        isDraggingTarget = false;
        controls.enabled = true;
        renderer.domElement.style.cursor = 'default';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for clean container responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 100);
        const h = Math.max(entry.contentRect.height, 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Render loop with software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const live = liveDataRef.current;

      // Update robot joint rotations in Robotics Z-up hierarchy
      if (rigRef.current) {
        rigRef.current.joint1Group.rotation.z = live.q[0];
        rigRef.current.joint2Group.rotation.y = -live.q[1];
        rigRef.current.joint3Group.rotation.y = -live.q[2];
      }

      // Update Target Marker & Drop Line
      if (targetMarkerRef.current) {
        targetMarkerRef.current.position.set(live.target[0], live.target[1], live.target[2]);
        const targetMat = targetMarkerRef.current.material as THREE.MeshStandardMaterial;
        targetMat.color.setHex(live.reachable ? 0xdc2626 : 0xd97706);
      }

      if (dropLineRef.current) {
        const posAttr = dropLineRef.current.geometry.attributes.position as THREE.BufferAttribute;
        posAttr.setXYZ(0, live.tcp[0], live.tcp[1], live.tcp[2]);
        posAttr.setXYZ(1, live.tcp[0], live.tcp[1], 0.002);
        posAttr.needsUpdate = true;
        dropLineRef.current.computeLineDistances();
      }

      // Handle Trail Reset
      if (live.trailResetToken !== lastTrailTokenRef.current) {
        lastTrailTokenRef.current = live.trailResetToken;
        trailCountRef.current = 0;
        lastTrailPtRef.current = [999, 999, 999];
        if (trailLineRef.current) {
          trailLineRef.current.geometry.setDrawRange(0, 0);
        }
      }

      // Append TCP point to trail ring-buffer if moved >= 2mm
      const [tx, ty, tz] = live.tcp;
      const [lx, ly, lz] = lastTrailPtRef.current;
      if (Math.hypot(tx - lx, ty - ly, tz - lz) >= 0.0025) {
        lastTrailPtRef.current = [tx, ty, tz];
        const buf = trailPositionsRef.current;
        if (trailCountRef.current < MAX_TRAIL_POINTS) {
          const idx = trailCountRef.current * 3;
          buf[idx] = tx;
          buf[idx + 1] = ty;
          buf[idx + 2] = tz;
          trailCountRef.current++;
        } else {
          // Shift buffer left by 1 vertex
          buf.copyWithin(0, 3, MAX_TRAIL_POINTS * 3);
          const idx = (MAX_TRAIL_POINTS - 1) * 3;
          buf[idx] = tx;
          buf[idx + 1] = ty;
          buf[idx + 2] = tz;
        }
        if (trailLineRef.current) {
          const attr = trailLineRef.current.geometry.attributes.position as THREE.BufferAttribute;
          attr.needsUpdate = true;
          trailLineRef.current.geometry.setDrawRange(0, trailCountRef.current);
        }
      }

      // Smooth exponential damping for camera presets
      if (cameraTransitionRef.current.active) {
        _camGoalPos.copy(cameraTransitionRef.current.pos);
        _camGoalTarget.copy(cameraTransitionRef.current.target);
        const alpha = 1 - Math.exp(-8 * dt);
        camera.position.lerp(_camGoalPos, alpha);
        controls.target.lerp(_camGoalTarget, alpha);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.005 &&
          controls.target.distanceTo(_camGoalTarget) < 0.005
        ) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      rig.dispose();
      materials.dispose();
      refGeo.dispose();
      refMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      wsGeo.dispose();
      dropGeo.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync DH link geometry & workspace envelope when links change
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.rebuildGeometry(links);
    }
    if (workspaceMeshRef.current) {
      workspaceMeshRef.current.geometry.dispose();
      workspaceMeshRef.current.geometry = new THREE.SphereGeometry(links.a2 + links.a3, 28, 18);
      workspaceMeshRef.current.position.set(0, 0, links.d1);
    }
  }, [links]);

  // Sync overlay visibility toggles
  useEffect(() => {
    if (workspaceMeshRef.current) {
      workspaceMeshRef.current.visible = showWorkspace;
    }
  }, [showWorkspace]);

  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.dhTriads.forEach((t) => {
        t.visible = showDhFrames;
      });
    }
  }, [showDhFrames]);

  useEffect(() => {
    if (trailLineRef.current) {
      trailLineRef.current.visible = showTrail;
    }
  }, [showTrail]);

  // Sync dashed reference trajectory geometry when trajectory config changes
  useEffect(() => {
    if (!refLineRef.current) return;
    const pts = sampleTrajectoryCurve(trajectory, 140);
    if (pts.length < 2) {
      refLineRef.current.visible = false;
      return;
    }
    refLineRef.current.visible = true;
    const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    refLineRef.current.geometry.dispose();
    refLineRef.current.geometry = new THREE.BufferGeometry().setFromPoints(vecs);
    refLineRef.current.computeLineDistances();
  }, [trajectory]);

  const handleSelectCameraPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    const pose = getPresetPose(preset);
    cameraTransitionRef.current.pos.set(...pose.pos);
    cameraTransitionRef.current.target.set(...pose.target);
    cameraTransitionRef.current.active = true;
  };

  return (
    <div className="relative w-full h-full bg-slate-50 overflow-hidden select-none">
      {/* Isolated WebGL Container (no sibling overlays inside) */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50/95 text-slate-800 p-6">
          <div className="max-w-sm text-center border border-slate-200 bg-white rounded-lg p-5">
            <p className="text-sm font-semibold">Konteks WebGL terputus</p>
            <p className="text-xs text-slate-500 mt-1">
              Peramban sedang memulihkan akselerasi grafis 3D. Muat ulang halaman jika tampilan belum kembali.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Compact Camera Presets (solid surface, zero backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1 bg-white/95 border border-slate-200 rounded-md p-1 shadow-xs">
        {(
          [
            { id: 'iso', label: 'Isometrik' },
            { id: 'top', label: 'Atas XY' },
            { id: 'side', label: 'Samping XZ' },
            { id: 'front', label: 'Depan YZ' },
          ] as { id: CameraPresetId; label: string }[]
        ).map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => handleSelectCameraPreset(cam.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePreset === cam.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {cam.label}
          </button>
        ))}
      </div>

      {/* Top-Right Compact Viewport Layer Toggles */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white/95 border border-slate-200 rounded-md p-1 shadow-xs">
        <button
          type="button"
          onClick={onToggleTrail}
          className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            showTrail
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Jejak TCP
        </button>
        <button
          type="button"
          onClick={onToggleDhFrames}
          className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            showDhFrames
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Sumbu DH
        </button>
        <button
          type="button"
          onClick={onToggleWorkspace}
          className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            showWorkspace
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Workspace
        </button>
      </div>

      {/* Bottom-Left Subtle Interaction Hint */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 bg-white/90 border border-slate-200 rounded px-2.5 py-1 text-[11px] text-slate-600">
        {isManualMode
          ? 'Seret bola merah untuk menggeser target XY · Putar kamera dengan klik-seret · Gulir untuk zoom'
          : 'Klik-seret untuk putar kamera 3D · Gulir untuk zoom · Garis putus: referensi · Biru: jejak aktual'}
      </div>
    </div>
  );
};
