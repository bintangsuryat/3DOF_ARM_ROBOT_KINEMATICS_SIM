export type Language = 'id' | 'en';

export interface Translations {
  topBar: {
    inReach: string;
    workspaceLimit: string;
    play: string;
    pause: string;
    reset: string;
    exportCsv: string;
    solverFk: string;
    solverNr: string;
    solverAnalytic: string;
  };
  sidebar: {
    tabMotion: string;
    tabKinematics: string;
    driveMode: string;
    ikLabel: string;
    fkLabel: string;
    ikButton: string;
    fkButton: string;
    trajectoryPattern: string;
    reach: string;
    trajectories: {
      infinity: string;
      circle: string;
      square: string;
      helix: string;
      manual: string;
    };
    manualTargetTitle: string;
    resetCenter: string;
    targetX: string;
    targetY: string;
    targetZ: string;
    trajectoryParams: string;
    radiusScale: string;
    angularSpeed: string;
    centerX: string;
    planeHeight: string;
    helixAmp: string;
    solverAndElbow: string;
    newtonRaphson: string;
    analyticClosed: string;
    elbowUp: string;
    elbowDown: string;
    fkTitle: string;
    homePose: string;
    q1Label: string;
    q2Label: string;
    q3Label: string;
    telemetryTitle: string;
    anglesLabel: string;
    tcpPositionLabel: string;
    errorIterLabel: string;
    iterUnit: string;
    manipulabilityLabel: string;
    linkDimensions: string;
    defaultButton: string;
    baseHeight: string;
    upperArm: string;
    forearm: string;
    dhTableTitle: string;
    dhJoint: string;
    matrixTitle: string;
    matrixSubtitle: string;
    madeBy: string;
  };
  viewport: {
    contextLostTitle: string;
    contextLostDesc: string;
    cameras: {
      iso: string;
      top: string;
      side: string;
      front: string;
    };
    tcpTrail: string;
    dhFrames: string;
    workspace: string;
    hintManual: string;
    hintTrajectory: string;
  };
  graphs: {
    ariaLabel: string;
    trayTitle: string;
    jointVelocityBtn: string;
    errorManipBtn: string;
    jointAnglesTitle: string;
    cartesianTitle: string;
    velocityTitle: string;
    errorManipTitle: string;
    errorSeriesLabel: string;
    manipSeriesLabel: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  id: {
    topBar: {
      inReach: 'Dalam Jangkauan',
      workspaceLimit: 'Batas Workspace',
      play: 'Putar',
      pause: 'Jeda',
      reset: 'Reset',
      exportCsv: 'Ekspor CSV',
      solverFk: 'Forward Kinematics (DH)',
      solverNr: 'IK: Newton-Raphson DLS',
      solverAnalytic: 'IK: Analitik Tertutup',
    },
    sidebar: {
      tabMotion: 'Lintasan & Target',
      tabKinematics: 'Sendi & Tabel DH',
      driveMode: 'Mode Penggerak',
      ikLabel: 'Inverse Kinematics',
      fkLabel: 'Forward Kinematics',
      ikButton: 'Inverse Kinematics',
      fkButton: 'Forward (Sendi)',
      trajectoryPattern: 'Pola Lintasan 3D',
      reach: 'Jangkauan',
      trajectories: {
        infinity: 'Infinity (∞)',
        circle: 'Lingkaran',
        square: 'Persegi',
        helix: 'Helix 3D',
        manual: 'Target Manual',
      },
      manualTargetTitle: 'Koordinat Target XYZ',
      resetCenter: 'Reset Pusat',
      targetX: 'Target X',
      targetY: 'Target Y',
      targetZ: 'Target Z',
      trajectoryParams: 'Parameter Lintasan',
      radiusScale: 'Radius / Skala (R)',
      angularSpeed: 'Kecepatan Sudut (ω)',
      centerX: 'Pusat X (X_c)',
      planeHeight: 'Ketinggian Bidang (Z_c)',
      helixAmp: 'Amplitudo Vertikal (ΔZ)',
      solverAndElbow: 'Metode Solver IK & Siku',
      newtonRaphson: 'Newton-Raphson',
      analyticClosed: 'Analitik Tertutup',
      elbowUp: 'Elbow-Up',
      elbowDown: 'Elbow-Down',
      fkTitle: 'Kontrol Sudut Sendi (FK)',
      homePose: 'Pose Awal',
      q1Label: 'q1 · Base Yaw',
      q2Label: 'q2 · Shoulder Pitch',
      q3Label: 'q3 · Elbow Pitch',
      telemetryTitle: 'Telemetri Kinematika',
      anglesLabel: 'Sudut q1 / q2 / q3',
      tcpPositionLabel: 'Posisi TCP (X, Y, Z)',
      errorIterLabel: 'Error / Iterasi Solver',
      iterUnit: 'iter',
      manipulabilityLabel: 'Manipulabilitas (|det J|)',
      linkDimensions: 'Dimensi Link Robot (m)',
      defaultButton: 'Default',
      baseHeight: 'Tinggi Base (d1)',
      upperArm: 'Lengan Atas (a2)',
      forearm: 'Lengan Bawah (a3)',
      dhTableTitle: 'Tabel Parameter Denavit-Hartenberg',
      dhJoint: 'Sendi',
      matrixTitle: 'Matriks Transformasi T₀³',
      matrixSubtitle: '4×4 Homogen',
      madeBy: 'Dibuat oleh Bean Electronics Labs',
    },
    viewport: {
      contextLostTitle: 'Konteks WebGL terputus',
      contextLostDesc:
        'Peramban sedang memulihkan akselerasi grafis 3D. Muat ulang halaman jika tampilan belum kembali.',
      cameras: {
        iso: 'Isometrik',
        top: 'Atas XY',
        side: 'Samping XZ',
        front: 'Depan YZ',
      },
      tcpTrail: 'Jejak TCP',
      dhFrames: 'Sumbu DH',
      workspace: 'Workspace',
      hintManual:
        'Seret bola merah untuk menggeser target XY · Putar kamera dengan klik-seret · Gulir untuk zoom',
      hintTrajectory:
        'Klik-seret untuk putar kamera 3D · Gulir untuk zoom · Garis putus: referensi · Biru: jejak aktual',
    },
    graphs: {
      ariaLabel: 'Grafik Gerakan Real-Time',
      trayTitle: 'Grafik Gerakan Real-Time',
      jointVelocityBtn: 'Kecepatan Sendi',
      errorManipBtn: 'Error & Manipulabilitas',
      jointAnglesTitle: 'Sudut Sendi (q1, q2, q3)',
      cartesianTitle: 'Posisi Kartesian (Target Putus vs Aktual)',
      velocityTitle: 'Kecepatan Sudut Sendi (dq/dt)',
      errorManipTitle: 'Error Pelacakan & Indeks Manipulabilitas',
      errorSeriesLabel: 'Error (mm)',
      manipSeriesLabel: 'Manip (x100)',
    },
  },
  en: {
    topBar: {
      inReach: 'In Reach',
      workspaceLimit: 'Workspace Limit',
      play: 'Play',
      pause: 'Pause',
      reset: 'Reset',
      exportCsv: 'Export CSV',
      solverFk: 'Forward Kinematics (DH)',
      solverNr: 'IK: Newton-Raphson DLS',
      solverAnalytic: 'IK: Closed-Form Analytic',
    },
    sidebar: {
      tabMotion: 'Trajectory & Target',
      tabKinematics: 'Joints & DH Table',
      driveMode: 'Drive Mode',
      ikLabel: 'Inverse Kinematics',
      fkLabel: 'Forward Kinematics',
      ikButton: 'Inverse Kinematics',
      fkButton: 'Forward (Joints)',
      trajectoryPattern: '3D Trajectory Pattern',
      reach: 'Max Reach',
      trajectories: {
        infinity: 'Infinity (∞)',
        circle: 'Circle',
        square: 'Square',
        helix: 'Helix 3D',
        manual: 'Manual Target',
      },
      manualTargetTitle: 'Target XYZ Coordinates',
      resetCenter: 'Reset Center',
      targetX: 'Target X',
      targetY: 'Target Y',
      targetZ: 'Target Z',
      trajectoryParams: 'Trajectory Parameters',
      radiusScale: 'Radius / Scale (R)',
      angularSpeed: 'Angular Speed (ω)',
      centerX: 'Center X (X_c)',
      planeHeight: 'Plane Height (Z_c)',
      helixAmp: 'Vertical Amplitude (ΔZ)',
      solverAndElbow: 'IK Solver & Elbow Branch',
      newtonRaphson: 'Newton-Raphson',
      analyticClosed: 'Closed-Form Analytic',
      elbowUp: 'Elbow-Up',
      elbowDown: 'Elbow-Down',
      fkTitle: 'Joint Angle Control (FK)',
      homePose: 'Home Pose',
      q1Label: 'q1 · Base Yaw',
      q2Label: 'q2 · Shoulder Pitch',
      q3Label: 'q3 · Elbow Pitch',
      telemetryTitle: 'Kinematics Telemetry',
      anglesLabel: 'Angles q1 / q2 / q3',
      tcpPositionLabel: 'TCP Position (X, Y, Z)',
      errorIterLabel: 'Error / Solver Iter',
      iterUnit: 'iter',
      manipulabilityLabel: 'Manipulability (|det J|)',
      linkDimensions: 'Robot Link Dimensions (m)',
      defaultButton: 'Default',
      baseHeight: 'Base Height (d1)',
      upperArm: 'Upper Arm (a2)',
      forearm: 'Forearm (a3)',
      dhTableTitle: 'Denavit-Hartenberg Parameters Table',
      dhJoint: 'Joint',
      matrixTitle: 'Transformation Matrix T₀³',
      matrixSubtitle: '4×4 Homogeneous',
      madeBy: 'Made by Bean Electronics Labs',
    },
    viewport: {
      contextLostTitle: 'WebGL context lost',
      contextLostDesc:
        'Your browser is recovering 3D graphics acceleration. Reload the page if the viewport does not return.',
      cameras: {
        iso: 'Isometric',
        top: 'Top XY',
        side: 'Side XZ',
        front: 'Front YZ',
      },
      tcpTrail: 'TCP Trail',
      dhFrames: 'DH Frames',
      workspace: 'Workspace',
      hintManual:
        'Drag the red sphere to move the XY target · Click-drag to orbit · Scroll to zoom',
      hintTrajectory:
        'Click-drag to orbit 3D camera · Scroll to zoom · Dashed: reference · Blue: actual trail',
    },
    graphs: {
      ariaLabel: 'Real-Time Motion Graphs',
      trayTitle: 'Real-Time Motion Graphs',
      jointVelocityBtn: 'Joint Velocity',
      errorManipBtn: 'Error & Manipulability',
      jointAnglesTitle: 'Joint Angles (q1, q2, q3)',
      cartesianTitle: 'Cartesian Position (Dashed Target vs Actual)',
      velocityTitle: 'Joint Angular Velocity (dq/dt)',
      errorManipTitle: 'Tracking Error & Manipulability Index',
      errorSeriesLabel: 'Error (mm)',
      manipSeriesLabel: 'Manip (x100)',
    },
  },
};
