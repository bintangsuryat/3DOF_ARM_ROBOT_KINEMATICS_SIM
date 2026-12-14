import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlMode, ControlSidebar } from './components/ControlSidebar';
import { MotionGraphsTray } from './components/MotionGraphsTray';
import { TopTelemetryRibbon } from './components/TopTelemetryRibbon';
import {
  DEFAULT_LINK_PARAMS,
  DEFAULT_TRAJECTORY_CONFIG,
  DEG_TO_RAD,
  ElbowConfig,
  ForwardKinematicsResult,
  JointAngles,
  RAD_TO_DEG,
  RobotLinkParams,
  SolverMode,
  TelemetrySample,
  TrajectoryConfig,
  Vec3,
  computeForwardKinematics,
  evaluateTrajectoryPoint,
  solveAnalyticIK,
  solveNewtonRaphsonIK,
} from './kinematics/kinematicsEngine';
import { RobotViewport3D, SceneLiveData } from './scene/RobotViewport3D';
import { Language, TRANSLATIONS } from './i18n/translations';

const MAX_HISTORY_SAMPLES = 360;
const LANG_STORAGE_KEY = 'bean_electronics_3dof_lang';

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'id';
}

export function App() {
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [controlMode, setControlMode] = useState<ControlMode>('ik');
  const [links, setLinks] = useState<RobotLinkParams>(DEFAULT_LINK_PARAMS);
  const [trajectory, setTrajectory] = useState<TrajectoryConfig>(DEFAULT_TRAJECTORY_CONFIG);
  const [manualTarget, setManualTarget] = useState<Vec3>([0.42, 0.0, 0.2]);
  const [fkAnglesDeg, setFkAnglesDeg] = useState<JointAngles>([0, 45, -90]);

  const [solverMode, setSolverMode] = useState<SolverMode>('newton-raphson');
  const [elbowConfig, setElbowConfig] = useState<ElbowConfig>('up');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [graphsExpanded, setGraphsExpanded] = useState<boolean>(true);

  const [showWorkspace, setShowWorkspace] = useState<boolean>(false);
  const [showDhFrames, setShowDhFrames] = useState<boolean>(false);
  const [showTrail, setShowTrail] = useState<boolean>(true);

  // Compute initial pose on the starting point of the trajectory
  const initialTarget = evaluateTrajectoryPoint(DEFAULT_TRAJECTORY_CONFIG, 0);
  const initialSolve = solveAnalyticIK(
    initialTarget,
    [0, 0.9, -1.5],
    DEFAULT_LINK_PARAMS,
    'up'
  );
  const initialFk = computeForwardKinematics(initialSolve.angles, DEFAULT_LINK_PARAMS);

  const initialSample: TelemetrySample = {
    t: 0,
    q: initialSolve.angles,
    qDeg: [
      initialSolve.angles[0] * RAD_TO_DEG,
      initialSolve.angles[1] * RAD_TO_DEG,
      initialSolve.angles[2] * RAD_TO_DEG,
    ],
    qDotDeg: [0, 0, 0],
    target: initialTarget,
    actual: initialSolve.tcp,
    errorMm: initialSolve.errorNorm * 1000,
    iterations: initialSolve.iterations,
    manipulability: initialSolve.manipulability,
    reachable: initialSolve.reachable,
  };

  const [latestSample, setLatestSample] = useState<TelemetrySample>(initialSample);
  const [fkResult, setFkResult] = useState<ForwardKinematicsResult>(initialFk);

  // High-frequency mutable simulation refs (no React re-render per frame)
  const simTimeRef = useRef<number>(0);
  const trajPhaseRef = useRef<number>(0);
  const qRef = useRef<JointAngles>(initialSolve.angles);
  const prevQRef = useRef<JointAngles>(initialSolve.angles);
  const historyRef = useRef<TelemetrySample[]>([initialSample]);
  const lastHistoryAppendRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);

  const sceneLiveDataRef = useRef<SceneLiveData>({
    q: initialSolve.angles,
    tcp: initialSolve.tcp,
    target: initialTarget,
    reachable: initialSolve.reachable,
    trailResetToken: 0,
  });

  // Refs mirroring React state for the rAF kinematics step
  const stateRef = useRef({
    controlMode,
    links,
    trajectory,
    manualTarget,
    fkAnglesDeg,
    solverMode,
    elbowConfig,
    isPlaying,
  });
  stateRef.current = {
    controlMode,
    links,
    trajectory,
    manualTarget,
    fkAnglesDeg,
    solverMode,
    elbowConfig,
    isPlaying,
  };

  const stepKinematics = useCallback((dt: number, recordHistory: boolean) => {
    const st = stateRef.current;
    let targetPt: Vec3;
    let qNext: JointAngles;
    let tcp: Vec3;
    let errorMm = 0;
    let iterations = 1;
    let manipulability = 0;
    let reachable = true;

    if (st.controlMode === 'fk') {
      qNext = [
        st.fkAnglesDeg[0] * DEG_TO_RAD,
        st.fkAnglesDeg[1] * DEG_TO_RAD,
        st.fkAnglesDeg[2] * DEG_TO_RAD,
      ];
      const fk = computeForwardKinematics(qNext, st.links);
      tcp = fk.tcp;
      targetPt = fk.tcp;
      manipulability = fk.manipulability;
      setFkResult(fk);
    } else {
      if (st.trajectory.type === 'manual') {
        targetPt = st.manualTarget;
      } else {
        trajPhaseRef.current += dt * st.trajectory.speed;
        targetPt = evaluateTrajectoryPoint(st.trajectory, trajPhaseRef.current);
      }

      const ikRes =
        st.solverMode === 'newton-raphson'
          ? solveNewtonRaphsonIK(
              targetPt,
              qRef.current,
              st.links,
              st.elbowConfig,
              24,
              1e-5
            )
          : solveAnalyticIK(targetPt, qRef.current, st.links, st.elbowConfig);

      qNext = ikRes.angles;
      tcp = ikRes.tcp;
      errorMm = ikRes.errorNorm * 1000;
      iterations = ikRes.iterations;
      manipulability = ikRes.manipulability;
      reachable = ikRes.reachable;
    }

    const safeDt = Math.max(dt, 1 / 120);
    const qDotDeg: JointAngles = [
      ((qNext[0] - prevQRef.current[0]) * RAD_TO_DEG) / safeDt,
      ((qNext[1] - prevQRef.current[1]) * RAD_TO_DEG) / safeDt,
      ((qNext[2] - prevQRef.current[2]) * RAD_TO_DEG) / safeDt,
    ];
    prevQRef.current = qRef.current;
    qRef.current = qNext;

    sceneLiveDataRef.current.q = qNext;
    sceneLiveDataRef.current.tcp = tcp;
    sceneLiveDataRef.current.target = targetPt;
    sceneLiveDataRef.current.reachable = reachable;

    const sample: TelemetrySample = {
      t: simTimeRef.current,
      q: qNext,
      qDeg: [
        qNext[0] * RAD_TO_DEG,
        qNext[1] * RAD_TO_DEG,
        qNext[2] * RAD_TO_DEG,
      ],
      qDotDeg,
      target: targetPt,
      actual: tcp,
      errorMm,
      iterations,
      manipulability,
      reachable,
    };

    if (recordHistory) {
      const hist = historyRef.current;
      hist.push(sample);
      if (hist.length > MAX_HISTORY_SAMPLES) {
        hist.shift();
      }
    }

    return sample;
  }, []);

  // Continuous 60fps simulation loop when playing
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const loop = (now: number) => {
      const rawDt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      if (stateRef.current.isPlaying) {
        simTimeRef.current += rawDt;
        const shouldAppendHistory = now - lastHistoryAppendRef.current >= 22;
        if (shouldAppendHistory) {
          lastHistoryAppendRef.current = now;
        }

        const sample = stepKinematics(rawDt, shouldAppendHistory);

        if (now - lastUiSyncRef.current >= 65) {
          lastUiSyncRef.current = now;
          setLatestSample(sample);
          setFkResult(computeForwardKinematics(sample.q, stateRef.current.links));
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [stepKinematics]);

  // Immediate evaluation when parameters change while paused or in manual/FK mode
  useEffect(() => {
    const sample = stepKinematics(0.016, false);
    setLatestSample(sample);
    setFkResult(computeForwardKinematics(sample.q, links));
  }, [
    controlMode,
    links,
    trajectory,
    manualTarget,
    fkAnglesDeg,
    solverMode,
    elbowConfig,
    stepKinematics,
  ]);

  const handleTrajectoryChange = (next: TrajectoryConfig) => {
    if (next.type !== trajectory.type) {
      sceneLiveDataRef.current.trailResetToken += 1;
      trajPhaseRef.current = 0;
    }
    setTrajectory(next);
  };

  const handleManualTargetDrag = useCallback((nextTarget: Vec3) => {
    setManualTarget(nextTarget);
  }, []);

  const handleControlModeChange = (mode: ControlMode) => {
    if (mode === 'fk') {
      setFkAnglesDeg([
        Number((qRef.current[0] * RAD_TO_DEG).toFixed(1)),
        Number((qRef.current[1] * RAD_TO_DEG).toFixed(1)),
        Number((qRef.current[2] * RAD_TO_DEG).toFixed(1)),
      ]);
    }
    sceneLiveDataRef.current.trailResetToken += 1;
    setControlMode(mode);
  };

  const handleResetTrail = () => {
    sceneLiveDataRef.current.trailResetToken += 1;
    simTimeRef.current = 0;
    trajPhaseRef.current = 0;
    const sample = stepKinematics(0.016, false);
    historyRef.current = [sample];
    setLatestSample(sample);
  };

  const handleExportCsv = () => {
    const header =
      't_s,q1_deg,q2_deg,q3_deg,dq1_deg_s,dq2_deg_s,dq3_deg_s,target_x_m,target_y_m,target_z_m,actual_x_m,actual_y_m,actual_z_m,error_mm,manipulability';
    const rows = historyRef.current.map((s) =>
      [
        s.t.toFixed(4),
        s.qDeg[0].toFixed(3),
        s.qDeg[1].toFixed(3),
        s.qDeg[2].toFixed(3),
        s.qDotDeg[0].toFixed(3),
        s.qDotDeg[1].toFixed(3),
        s.qDotDeg[2].toFixed(3),
        s.target[0].toFixed(5),
        s.target[1].toFixed(5),
        s.target[2].toFixed(5),
        s.actual[0].toFixed(5),
        s.actual[1].toFixed(5),
        s.actual[2].toFixed(5),
        s.errorMm.toFixed(4),
        s.manipulability.toFixed(6),
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bean_electronics_labs_3dof_${trajectory.type}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const t = TRANSLATIONS[language];

  const solverLabel =
    controlMode === 'fk'
      ? t.topBar.solverFk
      : solverMode === 'newton-raphson'
      ? t.topBar.solverNr
      : t.topBar.solverAnalytic;

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      <TopTelemetryRibbon
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onResetTrail={handleResetTrail}
        onExportCsv={handleExportCsv}
        reachable={latestSample.reachable}
        solverLabel={solverLabel}
        language={language}
        onLanguageChange={handleLanguageChange}
        t={t.topBar}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <ControlSidebar
          controlMode={controlMode}
          onControlModeChange={handleControlModeChange}
          trajectory={trajectory}
          onTrajectoryChange={handleTrajectoryChange}
          manualTarget={manualTarget}
          onManualTargetChange={setManualTarget}
          fkAnglesDeg={fkAnglesDeg}
          onFkAnglesDegChange={setFkAnglesDeg}
          links={links}
          onLinksChange={setLinks}
          solverMode={solverMode}
          onSolverModeChange={setSolverMode}
          elbowConfig={elbowConfig}
          onElbowConfigChange={setElbowConfig}
          latestSample={latestSample}
          fkResult={fkResult}
          t={t.sidebar}
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 min-h-[260px]">
            <RobotViewport3D
              links={links}
              trajectory={trajectory}
              liveDataRef={sceneLiveDataRef}
              showWorkspace={showWorkspace}
              showDhFrames={showDhFrames}
              showTrail={showTrail}
              isManualMode={controlMode === 'ik' && trajectory.type === 'manual'}
              onManualTargetDrag={handleManualTargetDrag}
              onToggleWorkspace={() => setShowWorkspace((v) => !v)}
              onToggleDhFrames={() => setShowDhFrames((v) => !v)}
              onToggleTrail={() => setShowTrail((v) => !v)}
              t={t.viewport}
            />
          </div>

          <MotionGraphsTray
            historyRef={historyRef}
            latestSample={latestSample}
            isExpanded={graphsExpanded}
            onToggleExpand={() => setGraphsExpanded((v) => !v)}
            t={t.graphs}
          />
        </main>
      </div>
    </div>
  );
}

export default App;
