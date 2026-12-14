import * as THREE from 'three';

export interface RobotMaterialLibrary {
  brushedAluminum: THREE.MeshStandardMaterial;
  castPedestal: THREE.MeshStandardMaterial;
  cobaltAnodized: THREE.MeshPhysicalMaterial;
  cyanAccent: THREE.MeshStandardMaterial;
  mattePolymer: THREE.MeshStandardMaterial;
  polishedChrome: THREE.MeshStandardMaterial;
  targetSphere: THREE.MeshStandardMaterial;
  workspaceWire: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  brushedBumpMap: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const v = 112 + Math.floor(Math.random() * 32);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
    // Fine horizontal micro-streaks
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 16 + Math.random() * 64;
      const v = 90 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, len, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  // Data map (bump/roughness) stays in linear NoColorSpace
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextSprite(
  text: string,
  maxAnisotropy: number,
  options?: { color?: string; fontSize?: number; scale?: number }
): THREE.Sprite {
  const color = options?.color ?? '#334155';
  const fontSize = options?.fontSize ?? 32;
  const scale = options?.scale ?? 0.11;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale * (canvas.width / canvas.height), scale, 1);
  return sprite;
}

export function createRobotMaterials(maxAnisotropy: number): RobotMaterialLibrary {
  const brushedBumpMap = createBrushedMetalTexture();
  brushedBumpMap.anisotropy = maxAnisotropy;
  const contactShadowTex = createContactShadowTexture();

  // Varied roughness/metalness across adjacent parts (>= 0.25 delta)
  const brushedAluminum = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.72,
    roughness: 0.30,
    bumpMap: brushedBumpMap,
    bumpScale: 0.0025,
  });

  const castPedestal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.35,
    roughness: 0.62,
  });

  const cobaltAnodized = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    metalness: 0.55,
    roughness: 0.26,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });

  const cyanAccent = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    metalness: 0.45,
    roughness: 0.34,
  });

  const mattePolymer = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.08,
    roughness: 0.84,
  });

  const polishedChrome = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.92,
    roughness: 0.14,
  });

  const targetSphere = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.3,
    metalness: 0.2,
    roughness: 0.28,
  });

  const workspaceWire = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    wireframe: true,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });

  return {
    brushedAluminum,
    castPedestal,
    cobaltAnodized,
    cyanAccent,
    mattePolymer,
    polishedChrome,
    targetSphere,
    workspaceWire,
    contactShadow,
    brushedBumpMap,
    contactShadowTex,
    dispose: () => {
      brushedAluminum.dispose();
      castPedestal.dispose();
      cobaltAnodized.dispose();
      cyanAccent.dispose();
      mattePolymer.dispose();
      polishedChrome.dispose();
      targetSphere.dispose();
      workspaceWire.dispose();
      contactShadow.dispose();
      brushedBumpMap.dispose();
      contactShadowTex.dispose();
    },
  };
}
