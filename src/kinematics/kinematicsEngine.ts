/**
 * 3-DOF Articulated Manipulator Kinematics Engine (Standard DH Convention, Z-Up)
 *
 * Joint 1 (Waist Yaw):     a1 = 0,  d1 = 0.22, alpha1 = +pi/2, theta1 = q1
 * Joint 2 (Shoulder Pitch): a2 = 0.42, d2 = 0,  alpha2 = 0,     theta2 = q2
 * Joint 3 (Elbow Pitch):    a3 = 0.36, d3 = 0,  alpha3 = 0,     theta3 = q3
 */

export type Vec3 = [number, number, number];
export type JointAngles = [number, number, number]; // radians [q1, q2, q3]
export type ElbowConfig = 'up' | 'down';
export type SolverMode = 'newton-raphson' | 'analytic';
export type TrajectoryType = 'infinity' | 'circle' | 'square' | 'helix' | 'manual';

export interface RobotLinkParams {
  d1: number; // Base height [m]
  a2: number; // Upper arm length [m]
  a3: number; // Forearm length [m]
}

export interface TrajectoryConfig {
  type: TrajectoryType;
  center: Vec3;
  radius: number; // [m]
  speed: number; // [rad/s] cycle speed
  helixAmp: number; // [m] vertical oscillation for helix
}

export interface JointFrame {
  origin: Vec3;
  xAxis: Vec3;
  yAxis: Vec3;
  zAxis: Vec3;
  matrix: number[]; // 4x4 row-major homogeneous transform T_0^i
}

export interface ForwardKinematicsResult {
  frames: [JointFrame, JointFrame, JointFrame, JointFrame]; // O0, O1, O2, O3 (TCP)
  tcp: Vec3;
  jacobian: number[][]; // 3x3 translational Jacobian J(q)
  manipulability: number; // sqrt(det(J * J^T))
}

export interface InverseKinematicsResult {
  angles: JointAngles;
  tcp: Vec3;
  clampedTarget: Vec3;
  reachable: boolean;
  errorNorm: number; // [m]
  iterations: number;
  converged: boolean;
  manipulability: number;
}

export interface TelemetrySample {
  t: number;
  q: JointAngles; // radians
  qDeg: JointAngles; // degrees
  qDotDeg: JointAngles; // deg/s
  target: Vec3;
  actual: Vec3;
  errorMm: number;
  iterations: number;
  manipulability: number;
  reachable: boolean;
}

export const DEFAULT_LINK_PARAMS: RobotLinkParams = {
  d1: 0.22,
  a2: 0.42,
  a3: 0.36,
};

export const DEFAULT_TRAJECTORY_CONFIG: TrajectoryConfig = {
  type: 'infinity',
  center: [0.42, 0.0, 0.14],
  radius: 0.15,
  speed: 1.25,
  helixAmp: 0.07,
};

export const RAD_TO_DEG = 180 / Math.PI;
export const DEG_TO_RAD = Math.PI / 180;

/**
 * Standard Denavit-Hartenberg 4x4 transformation matrix (row-major):
 * T = Rz(theta) * Tz(d) * Tx(a) * Rx(alpha)
 */
export function dhTransform(theta: number, d: number, a: number, alpha: number): number[] {
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);

  return [
    ct, -st * ca, st * sa, a * ct,
    st, ct * ca, -ct * sa, a * st,
    0, sa, ca, d,
    0, 0, 0, 1,
  ];
}

export function mulMat4(A: number[], B: number[]): number[] {
  const C = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r++) {
    const r4 = r * 4;
    for (let c = 0; c < 4; c++) {
      C[r4 + c] =
        A[r4] * B[c] +
        A[r4 + 1] * B[4 + c] +
        A[r4 + 2] * B[8 + c] +
        A[r4 + 3] * B[12 + c];
    }
  }
  return C;
}

function extractFrame(T: number[]): JointFrame {
  return {
    origin: [T[3], T[7], T[11]],
    xAxis: [T[0], T[4], T[8]],
    yAxis: [T[1], T[5], T[9]],
    zAxis: [T[2], T[6], T[10]],
    matrix: T,
  };
}

/**
 * Computes full Forward Kinematics (all DH frames O0..O3), 3x3 Jacobian, and manipulability.
 */
export function computeForwardKinematics(
  q: JointAngles,
  links: RobotLinkParams
): ForwardKinematicsResult {
  const [q1, q2, q3] = q;
  const { d1, a2, a3 } = links;

  const T0: number[] = [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];
  const A1 = dhTransform(q1, d1, 0, Math.PI / 2);
  const A2 = dhTransform(q2, 0, a2, 0);
  const A3 = dhTransform(q3, 0, a3, 0);

  const T1 = mulMat4(T0, A1);
  const T2 = mulMat4(T1, A2);
  const T3 = mulMat4(T2, A3);

  const f0 = extractFrame(T0);
  const f1 = extractFrame(T1);
  const f2 = extractFrame(T2);
  const f3 = extractFrame(T3);

  // Analytical 3x3 translational Jacobian J(q)
  const c1 = Math.cos(q1);
  const s1 = Math.sin(q1);
  const c2 = Math.cos(q2);
  const s2 = Math.sin(q2);
  const c23 = Math.cos(q2 + q3);
  const s23 = Math.sin(q2 + q3);

  const R = a2 * c2 + a3 * c23;
  const S = a2 * s2 + a3 * s23;

  const J: number[][] = [
    [-R * s1, -c1 * S, -c1 * a3 * s23],
    [R * c1, -s1 * S, -s1 * a3 * s23],
    [0, R, a3 * c23],
  ];

  // det(J) = R * a2 * a3 * sin(q3)
  const detJ =
    J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
    J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
    J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0]);

  return {
    frames: [f0, f1, f2, f3],
    tcp: f3.origin,
    jacobian: J,
    manipulability: Math.abs(detJ),
  };
}

/**
 * Unwraps angle `next` to be continuous with `prev`.
 */
export function unwrapAngle(next: number, prev: number): number {
  let diff = next - prev;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return prev + diff;
}

/**
 * Clamps target to spherical workspace centered at shoulder (0, 0, d1).
 */
export function clampTargetToWorkspace(
  target: Vec3,
  links: RobotLinkParams
): { clamped: Vec3; reachable: boolean } {
  const { d1, a2, a3 } = links;
  const minR = Math.abs(a2 - a3) + 0.015;
  const maxR = a2 + a3 - 0.008;

  const dx = target[0];
  const dy = target[1];
  const dz = target[2] - d1;
  const dist = Math.hypot(dx, dy, dz);

  // Prevent dipping below floor z = 0.02m
  const floorClampedZ = Math.max(target[2], 0.01);
  const zWasClamped = floorClampedZ !== target[2];

  if (dist >= minR && dist <= maxR && !zWasClamped) {
    return { clamped: [target[0], target[1], target[2]], reachable: true };
  }

  const safeDist = Math.max(dist, 1e-6);
  const clampedDist = Math.min(Math.max(dist, minR), maxR);
  const scale = clampedDist / safeDist;

  const cx = dx * scale;
  const cy = dy * scale;
  const cz = Math.max(d1 + dz * scale, 0.01);

  return {
    clamped: [cx, cy, cz],
    reachable: false,
  };
}

/**
 * Analytical closed-form IK for 3-DOF Articulated Manipulator.
 */
export function solveAnalyticIK(
  target: Vec3,
  prevQ: JointAngles,
  links: RobotLinkParams,
  elbowConfig: ElbowConfig
): InverseKinematicsResult {
  const { d1, a2, a3 } = links;
  const { clamped, reachable } = clampTargetToWorkspace(target, links);
  const [x, y, z] = clamped;

  const rxy = Math.hypot(x, y);
  const rawQ1 = rxy > 1e-5 ? Math.atan2(y, x) : prevQ[0];
  const q1 = unwrapAngle(rawQ1, prevQ[0]);

  const s = z - d1;
  const dSq = rxy * rxy + s * s;
  let cosQ3 = (dSq - a2 * a2 - a3 * a3) / (2 * a2 * a3);
  cosQ3 = Math.max(-1, Math.min(1, cosQ3));

  const q3Mag = Math.acos(cosQ3);
  const q3 = elbowConfig === 'up' ? -q3Mag : q3Mag;

  const q2 = Math.atan2(s, rxy) - Math.atan2(a3 * Math.sin(q3), a2 + a3 * Math.cos(q3));
  const angles: JointAngles = [q1, q2, q3];

  const fk = computeForwardKinematics(angles, links);
  const errorNorm = Math.hypot(
    target[0] - fk.tcp[0],
    target[1] - fk.tcp[1],
    target[2] - fk.tcp[2]
  );

  return {
    angles,
    tcp: fk.tcp,
    clampedTarget: clamped,
    reachable,
    errorNorm,
    iterations: 1,
    converged: true,
    manipulability: fk.manipulability,
  };
}

/**
 * Solves 3x3 linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinear3x3(A: number[][], b: Vec3): Vec3 | null {
  const M = [
    [A[0][0], A[0][1], A[0][2], b[0]],
    [A[1][0], A[1][1], A[1][2], b[1]],
    [A[2][0], A[2][1], A[2][2], b[2]],
  ];

  for (let col = 0; col < 3; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < 3; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (maxVal < 1e-12) return null;

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let row = col + 1; row < 3; row++) {
      const factor = M[row][col] / pivot;
      for (let k = col; k < 4; k++) {
        M[row][k] -= factor * M[col][k];
      }
    }
  }

  const x2 = M[2][3] / M[2][2];
  const x1 = (M[1][3] - M[1][2] * x2) / M[1][1];
  const x0 = (M[0][3] - M[0][1] * x1 - M[0][2] * x2) / M[0][0];
  return [x0, x1, x2];
}

/**
 * Newton-Raphson IK Solver with Damped Least-Squares (Levenberg-Marquardt) regularization
 * for smooth singularity handling:
 *   dq = J^T * (J * J^T + lambda^2 * I)^(-1) * e
 */
export function solveNewtonRaphsonIK(
  target: Vec3,
  initialQ: JointAngles,
  links: RobotLinkParams,
  elbowConfig: ElbowConfig,
  maxIterations = 24,
  tolerance = 1e-5
): InverseKinematicsResult {
  const { clamped, reachable } = clampTargetToWorkspace(target, links);

  let q: JointAngles = [initialQ[0], initialQ[1], initialQ[2]];

  // Ensure initial guess matches requested elbow branch if currently flipped
  const desiredSign = elbowConfig === 'up' ? -1 : 1;
  if (Math.abs(q[2]) < 0.05 || Math.sign(q[2]) !== desiredSign) {
    // Gentle bias away from exact elbow singularity toward requested branch
    const analyticSeed = solveAnalyticIK(clamped, initialQ, links, elbowConfig);
    if (
      Math.hypot(
        q[0] - analyticSeed.angles[0],
        q[1] - analyticSeed.angles[1],
        q[2] - analyticSeed.angles[2]
      ) > 0.65
    ) {
      q = [analyticSeed.angles[0], analyticSeed.angles[1], analyticSeed.angles[2]];
    } else if (Math.abs(q[2]) < 0.02) {
      q[2] = desiredSign * 0.12;
    }
  }

  let iter = 0;
  let fk = computeForwardKinematics(q, links);
  let err: Vec3 = [
    clamped[0] - fk.tcp[0],
    clamped[1] - fk.tcp[1],
    clamped[2] - fk.tcp[2],
  ];
  let errNorm = Math.hypot(err[0], err[1], err[2]);

  while (iter < maxIterations && errNorm > tolerance) {
    iter++;
    const J = fk.jacobian;

    // Adaptive damping near singularities
    const manip = fk.manipulability;
    const lambda = manip < 0.008 ? 0.045 : 0.008;
    const lambdaSq = lambda * lambda;

    // Compute J * J^T + lambda^2 * I (3x3)
    const JJT: number[][] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        let sum = i === j ? lambdaSq : 0;
        for (let k = 0; k < 3; k++) {
          sum += J[i][k] * J[j][k];
        }
        JJT[i][j] = sum;
      }
    }

    const xi = solveLinear3x3(JJT, err);
    if (!xi) break;

    // dq = J^T * xi
    let dq0 = J[0][0] * xi[0] + J[1][0] * xi[1] + J[2][0] * xi[2];
    let dq1 = J[0][1] * xi[0] + J[1][1] * xi[1] + J[2][1] * xi[2];
    let dq2 = J[0][2] * xi[0] + J[1][2] * xi[1] + J[2][2] * xi[2];

    // Step clamp for numerical stability
    const maxStep = 0.35;
    const stepNorm = Math.hypot(dq0, dq1, dq2);
    if (stepNorm > maxStep) {
      const s = maxStep / stepNorm;
      dq0 *= s;
      dq1 *= s;
      dq2 *= s;
    }

    q = [q[0] + dq0, q[1] + dq1, q[2] + dq2];

    // Enforce elbow branch consistency
    if (elbowConfig === 'up' && q[2] > 0.02) {
      q[2] = -Math.abs(q[2]);
    } else if (elbowConfig === 'down' && q[2] < -0.02) {
      q[2] = Math.abs(q[2]);
    }

    fk = computeForwardKinematics(q, links);
    err = [
      clamped[0] - fk.tcp[0],
      clamped[1] - fk.tcp[1],
      clamped[2] - fk.tcp[2],
    ];
    errNorm = Math.hypot(err[0], err[1], err[2]);
  }

  // Normalize q2, q3 into [-pi, pi] while keeping q1 unwrapped continuously
  q[0] = unwrapAngle(q[0], initialQ[0]);
  q[1] = Math.atan2(Math.sin(q[1]), Math.cos(q[1]));
  q[2] = Math.atan2(Math.sin(q[2]), Math.cos(q[2]));

  const totalErrorNorm = Math.hypot(
    target[0] - fk.tcp[0],
    target[1] - fk.tcp[1],
    target[2] - fk.tcp[2]
  );

  return {
    angles: q,
    tcp: fk.tcp,
    clampedTarget: clamped,
    reachable,
    errorNorm: totalErrorNorm,
    iterations: Math.max(iter, 1),
    converged: errNorm <= 1e-3,
    manipulability: fk.manipulability,
  };
}

/**
 * Evaluates a point along the selected 3D trajectory at parameter phase `tau` (radians).
 */
export function evaluateTrajectoryPoint(config: TrajectoryConfig, tau: number): Vec3 {
  const [cx, cy, cz] = config.center;
  const R = config.radius;

  switch (config.type) {
    case 'circle': {
      return [cx + R * Math.cos(tau), cy + R * Math.sin(tau), cz];
    }

    case 'infinity': {
      // Lemniscate-style figure-8 in XY plane matching the reference screenshot
      const x = cx + 0.58 * R * Math.sin(2 * tau);
      const y = cy + 1.05 * R * Math.sin(tau);
      return [x, y, cz];
    }

    case 'square': {
      // Smooth perimeter interpolation around a square [-R, R]^2 in XY
      const normalized = ((tau / (2 * Math.PI)) % 1 + 1) % 1;
      const p = normalized * 4;
      const edge = Math.floor(p);
      const u = p - edge;

      let dx = 0;
      let dy = 0;
      if (edge === 0) {
        dx = -R + 2 * R * u;
        dy = -R;
      } else if (edge === 1) {
        dx = R;
        dy = -R + 2 * R * u;
      } else if (edge === 2) {
        dx = R - 2 * R * u;
        dy = R;
      } else {
        dx = -R;
        dy = R - 2 * R * u;
      }
      return [cx + dx, cy + dy, cz];
    }

    case 'helix': {
      // 3D spatial spiral / undulating circle
      const x = cx + R * Math.cos(tau);
      const y = cy + R * Math.sin(tau);
      const z = Math.max(0.03, cz + config.helixAmp * Math.sin(2 * tau));
      return [x, y, z];
    }

    case 'manual':
    default:
      return [cx, cy, cz];
  }
}

/**
 * Generates an array of reference points for drawing the planned 3D trajectory curve.
 */
export function sampleTrajectoryCurve(config: TrajectoryConfig, segments = 128): Vec3[] {
  if (config.type === 'manual') return [];

  if (config.type === 'square') {
    const [cx, cy, cz] = config.center;
    const R = config.radius;
    return [
      [cx - R, cy - R, cz],
      [cx + R, cy - R, cz],
      [cx + R, cy + R, cz],
      [cx - R, cy + R, cz],
      [cx - R, cy - R, cz],
    ];
  }

  const pts: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const tau = (i / segments) * 2 * Math.PI;
    pts.push(evaluateTrajectoryPoint(config, tau));
  }
  return pts;
}
