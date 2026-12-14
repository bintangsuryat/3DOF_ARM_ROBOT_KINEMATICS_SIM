import React, { useState } from 'react';
import {
  ElbowConfig,
  ForwardKinematicsResult,
  JointAngles,
  RAD_TO_DEG,
  RobotLinkParams,
  SolverMode,
  TelemetrySample,
  TrajectoryConfig,
  TrajectoryType,
  Vec3,
} from '../kinematics/kinematicsEngine';
import { Translations } from '../i18n/translations';

export type ControlMode = 'ik' | 'fk';

interface ControlSidebarProps {
  controlMode: ControlMode;
  onControlModeChange: (mode: ControlMode) => void;
  trajectory: TrajectoryConfig;
  onTrajectoryChange: (next: TrajectoryConfig) => void;
  manualTarget: Vec3;
  onManualTargetChange: (next: Vec3) => void;
  fkAnglesDeg: JointAngles;
  onFkAnglesDegChange: (next: JointAngles) => void;
  links: RobotLinkParams;
  onLinksChange: (next: RobotLinkParams) => void;
  solverMode: SolverMode;
  onSolverModeChange: (mode: SolverMode) => void;
  elbowConfig: ElbowConfig;
  onElbowConfigChange: (cfg: ElbowConfig) => void;
  latestSample: TelemetrySample;
  fkResult: ForwardKinematicsResult;
  t: Translations['sidebar'];
}

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  controlMode,
  onControlModeChange,
  trajectory,
  onTrajectoryChange,
  manualTarget,
  onManualTargetChange,
  fkAnglesDeg,
  onFkAnglesDegChange,
  links,
  onLinksChange,
  solverMode,
  onSolverModeChange,
  elbowConfig,
  onElbowConfigChange,
  latestSample,
  fkResult,
  t,
}) => {
  const [activeTab, setActiveTab] = useState<'motion' | 'kinematics'>('motion');

  const trajectoryOptions: { id: TrajectoryType; label: string }[] = [
    { id: 'infinity', label: t.trajectories.infinity },
    { id: 'circle', label: t.trajectories.circle },
    { id: 'square', label: t.trajectories.square },
    { id: 'helix', label: t.trajectories.helix },
    { id: 'manual', label: t.trajectories.manual },
  ];

  const maxReach = links.a2 + links.a3;
  const tcpMatrix = fkResult.frames[3].matrix;

  return (
    <aside className="w-full lg:w-[348px] shrink-0 bg-white border-r border-slate-200 flex flex-col min-h-0">
      {/* Segmented Tab Header */}
      <div className="p-3 border-b border-slate-200 bg-slate-50/60">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('motion')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'motion'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabMotion}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('kinematics')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'kinematics'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabKinematics}
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-5">
        {activeTab === 'motion' ? (
          <>
            {/* Mode Kinematika */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-slate-800">{t.driveMode}</h2>
                <span className="text-[11px] font-mono text-slate-500">
                  {controlMode === 'ik' ? t.ikLabel : t.fkLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
                <button
                  type="button"
                  onClick={() => onControlModeChange('ik')}
                  className={`py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    controlMode === 'ik'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.ikButton}
                </button>
                <button
                  type="button"
                  onClick={() => onControlModeChange('fk')}
                  className={`py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    controlMode === 'fk'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.fkButton}
                </button>
              </div>
            </div>

            {controlMode === 'ik' ? (
              <>
                {/* Trajectory Selector */}
                <div className="pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xs font-semibold text-slate-800">{t.trajectoryPattern}</h2>
                    <span className="text-[11px] font-mono text-slate-500">
                      {t.reach} {maxReach.toFixed(2)} m
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {trajectoryOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onTrajectoryChange({
                            ...trajectory,
                            type: opt.id,
                          })
                        }
                        className={`px-2.5 py-2 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          trajectory.type === opt.id
                            ? 'bg-blue-50 border-blue-600 text-blue-700'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Parameters (Trajectory vs Manual XYZ) */}
                {trajectory.type === 'manual' ? (
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-slate-800">{t.manualTargetTitle}</h2>
                      <button
                        type="button"
                        onClick={() => onManualTargetChange([0.42, 0.0, 0.22])}
                        className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                      >
                        {t.resetCenter}
                      </button>
                    </div>
                    {(
                      [
                        { idx: 0, label: t.targetX, min: -0.65, max: 0.72, color: 'text-red-600' },
                        { idx: 1, label: t.targetY, min: -0.65, max: 0.65, color: 'text-emerald-600' },
                        { idx: 2, label: t.targetZ, min: 0.02, max: 0.85, color: 'text-blue-600' },
                      ] as const
                    ).map((axis) => (
                      <div key={axis.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className={`font-semibold ${axis.color}`}>{axis.label}</span>
                          <span className="font-mono tabular-nums text-slate-800">
                            {manualTarget[axis.idx].toFixed(3)} m
                          </span>
                        </div>
                        <input
                          type="range"
                          className="w-full kinematic-slider"
                          min={axis.min}
                          max={axis.max}
                          step={0.005}
                          value={manualTarget[axis.idx]}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            const next: Vec3 = [...manualTarget] as Vec3;
                            next[axis.idx] = val;
                            onManualTargetChange(next);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <h2 className="text-xs font-semibold text-slate-800">{t.trajectoryParams}</h2>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600">{t.radiusScale}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {trajectory.radius.toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        className="w-full kinematic-slider"
                        min={0.05}
                        max={0.28}
                        step={0.01}
                        value={trajectory.radius}
                        onChange={(e) =>
                          onTrajectoryChange({
                            ...trajectory,
                            radius: parseFloat(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600">{t.angularSpeed}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {trajectory.speed.toFixed(2)} rad/s
                        </span>
                      </div>
                      <input
                        type="range"
                        className="w-full kinematic-slider"
                        min={0.2}
                        max={3.5}
                        step={0.05}
                        value={trajectory.speed}
                        onChange={(e) =>
                          onTrajectoryChange({
                            ...trajectory,
                            speed: parseFloat(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600">{t.centerX}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {trajectory.center[0].toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        className="w-full kinematic-slider"
                        min={0.18}
                        max={0.58}
                        step={0.01}
                        value={trajectory.center[0]}
                        onChange={(e) =>
                          onTrajectoryChange({
                            ...trajectory,
                            center: [
                              parseFloat(e.target.value),
                              trajectory.center[1],
                              trajectory.center[2],
                            ],
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600">{t.planeHeight}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {trajectory.center[2].toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        className="w-full kinematic-slider"
                        min={0.04}
                        max={0.48}
                        step={0.01}
                        value={trajectory.center[2]}
                        onChange={(e) =>
                          onTrajectoryChange({
                            ...trajectory,
                            center: [
                              trajectory.center[0],
                              trajectory.center[1],
                              parseFloat(e.target.value),
                            ],
                          })
                        }
                      />
                    </div>

                    {trajectory.type === 'helix' && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">{t.helixAmp}</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {trajectory.helixAmp.toFixed(2)} m
                          </span>
                        </div>
                        <input
                          type="range"
                          className="w-full kinematic-slider"
                          min={0.02}
                          max={0.16}
                          step={0.01}
                          value={trajectory.helixAmp}
                          onChange={(e) =>
                            onTrajectoryChange({
                              ...trajectory,
                              helixAmp: parseFloat(e.target.value),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Solver & Elbow Configuration */}
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <h2 className="text-xs font-semibold text-slate-800">{t.solverAndElbow}</h2>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => onSolverModeChange('newton-raphson')}
                      className={`py-1 px-2 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        solverMode === 'newton-raphson'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.newtonRaphson}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSolverModeChange('analytic')}
                      className={`py-1 px-2 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        solverMode === 'analytic'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.analyticClosed}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => onElbowConfigChange('up')}
                      className={`py-1 px-2 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        elbowConfig === 'up'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.elbowUp}
                    </button>
                    <button
                      type="button"
                      onClick={() => onElbowConfigChange('down')}
                      className={`py-1 px-2 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        elbowConfig === 'down'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.elbowDown}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Forward Kinematics Direct Joint Sliders */
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-slate-800">{t.fkTitle}</h2>
                  <button
                    type="button"
                    onClick={() => onFkAnglesDegChange([0, 45, -90])}
                    className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                  >
                    {t.homePose}
                  </button>
                </div>

                {(
                  [
                    { idx: 0, label: t.q1Label, min: -180, max: 180, color: 'text-red-600' },
                    { idx: 1, label: t.q2Label, min: -30, max: 160, color: 'text-emerald-600' },
                    { idx: 2, label: t.q3Label, min: -165, max: 165, color: 'text-blue-600' },
                  ] as const
                ).map((joint) => (
                  <div key={joint.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${joint.color}`}>{joint.label}</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {fkAnglesDeg[joint.idx].toFixed(1)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      className="w-full kinematic-slider"
                      min={joint.min}
                      max={joint.max}
                      step={0.5}
                      value={fkAnglesDeg[joint.idx]}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        const next: JointAngles = [...fkAnglesDeg] as JointAngles;
                        next[joint.idx] = val;
                        onFkAnglesDegChange(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Live Quantitative Telemetry Block */}
            <div className="pt-3 border-t border-slate-200">
              <h2 className="text-xs font-semibold text-slate-800 mb-2">{t.telemetryTitle}</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">{t.anglesLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 text-[11px]">
                    {latestSample.qDeg[0].toFixed(1)}° / {latestSample.qDeg[1].toFixed(1)}° /{' '}
                    {latestSample.qDeg[2].toFixed(1)}°
                  </div>
                </div>
                <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">{t.tcpPositionLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 text-[11px]">
                    {latestSample.actual[0].toFixed(2)}, {latestSample.actual[1].toFixed(2)},{' '}
                    {latestSample.actual[2].toFixed(2)} m
                  </div>
                </div>
                <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">{t.errorIterLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 text-[11px]">
                    {latestSample.errorMm.toFixed(2)} mm · {latestSample.iterations} {t.iterUnit}
                  </div>
                </div>
                <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">{t.manipulabilityLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 text-[11px]">
                    {latestSample.manipulability.toFixed(4)}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Tab 2: DH Parameters Table, Link Lengths, and Matrix T_0^3 */
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-800">{t.linkDimensions}</h2>
                <button
                  type="button"
                  onClick={() => onLinksChange({ d1: 0.22, a2: 0.42, a3: 0.36 })}
                  className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {t.defaultButton}
                </button>
              </div>

              {(
                [
                  { key: 'd1', label: t.baseHeight, min: 0.12, max: 0.35 },
                  { key: 'a2', label: t.upperArm, min: 0.22, max: 0.55 },
                  { key: 'a3', label: t.forearm, min: 0.2, max: 0.5 },
                ] as const
              ).map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">{item.label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {links[item.key].toFixed(2)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    className="w-full kinematic-slider"
                    min={item.min}
                    max={item.max}
                    step={0.01}
                    value={links[item.key]}
                    onChange={(e) =>
                      onLinksChange({
                        ...links,
                        [item.key]: parseFloat(e.target.value),
                      })
                    }
                  />
                </div>
              ))}
            </div>

            {/* DH Parameters Table (Standard Convention, inspired by reference screenshot) */}
            <div className="pt-3 border-t border-slate-200">
              <h2 className="text-xs font-semibold text-slate-800 mb-2">
                {t.dhTableTitle}
              </h2>
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-[11px] font-mono tabular-nums text-center border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="py-1.5 px-1.5 font-semibold">{t.dhJoint}</th>
                      <th className="py-1.5 px-1.5 font-semibold">aᵢ (m)</th>
                      <th className="py-1.5 px-1.5 font-semibold">dᵢ (m)</th>
                      <th className="py-1.5 px-1.5 font-semibold">αᵢ (rad)</th>
                      <th className="py-1.5 px-1.5 font-semibold">θᵢ (deg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-slate-800">
                    <tr>
                      <td className="py-1.5 px-1.5 font-semibold text-red-600">1</td>
                      <td className="py-1.5 px-1.5">0.000</td>
                      <td className="py-1.5 px-1.5">{links.d1.toFixed(3)}</td>
                      <td className="py-1.5 px-1.5">π/2</td>
                      <td className="py-1.5 px-1.5 font-semibold">
                        {(latestSample.q[0] * RAD_TO_DEG).toFixed(1)}°
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-1.5 font-semibold text-emerald-600">2</td>
                      <td className="py-1.5 px-1.5">{links.a2.toFixed(3)}</td>
                      <td className="py-1.5 px-1.5">0.000</td>
                      <td className="py-1.5 px-1.5">0</td>
                      <td className="py-1.5 px-1.5 font-semibold">
                        {(latestSample.q[1] * RAD_TO_DEG).toFixed(1)}°
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-1.5 font-semibold text-blue-600">3</td>
                      <td className="py-1.5 px-1.5">{links.a3.toFixed(3)}</td>
                      <td className="py-1.5 px-1.5">0.000</td>
                      <td className="py-1.5 px-1.5">0</td>
                      <td className="py-1.5 px-1.5 font-semibold">
                        {(latestSample.q[2] * RAD_TO_DEG).toFixed(1)}°
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Homogeneous Transformation Matrix T_0^3 */}
            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-slate-800">{t.matrixTitle}</h2>
                <span className="text-[11px] font-mono text-slate-500">{t.matrixSubtitle}</span>
              </div>
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] tabular-nums">
                <div className="grid grid-cols-4 gap-1 text-right">
                  {tcpMatrix.map((val, idx) => {
                    const isPosCol = idx % 4 === 3 && idx < 12;
                    return (
                      <span
                        key={idx}
                        className={`px-1 py-0.5 rounded ${
                          isPosCol ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700'
                        }`}
                      >
                        {val.toFixed(3)}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Clean Studio Attribution Footer */}
      <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
        <span>{t.madeBy}</span>
        <span className="font-mono">3-DOF RRR</span>
      </div>
    </aside>
  );
};
