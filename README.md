<p align="center">
  <img src="public/assets/aistudio/bean_ee501aef.png" alt="Bean Electronics Labs" width="320" />
</p>

# Bean Electronics Labs : 3 DOF Kinematics Robot Arm Simulator

An interactive web-based Forward Kinematics and Inverse Kinematics simulator for a **3-DOF (RRR) articulated robot arm**, featuring real-time 3D visualization (Three.js) and synchronized joint-angle and Cartesian ($X, Y, Z$) motion graphs in a clean engineering lab interface.

## Simulator Preview

<p align="center">
  <img src="public/assets/aistudio/simulator_preview.png" alt="Bean Electronics Labs : 3 DOF Kinematics Robot Arm Simulator Full View" width="100%" />
</p>

---

## Key Features

- **Interactive 3D Visualization (Three.js)**
  - Procedurally built 3-DOF articulated robot arm complete with a cast pedestal, shoulder/elbow actuators, and an end-effector stylus with local coordinate frame triad (**X** Red, **Y** Green, **Z** Blue).
  - Calibrated 3D coordinate bounding box ($X, Y, Z$ in meters) with live TCP actual trail, dashed reference trajectory curve, toggleable per-joint DH coordinate frames, and reachable workspace envelope.
  - Smooth damped camera controls (*orbit*, *zoom*, *pan*) and quick camera presets (**Isometric**, **Top XY**, **Side XZ**, **Front YZ**).

- **Dual Kinematics Modes & IK Solvers**
  - **Inverse Kinematics (IK)**:
    - **Newton-Raphson (Damped Least-Squares / Levenberg-Marquardt)** solver using the $3 \times 3$ analytical Jacobian for stable behavior near singularities, displaying live iteration count and convergence error.
    - **Closed-Form Analytic** solver with selectable **Elbow-Up** or **Elbow-Down** configuration branches.
  - **Forward Kinematics (FK)**: Direct joint-angle sliders ($q_1, q_2, q_3$) to inspect end-effector pose and the live $4 \times 4$ homogeneous transformation matrix $T_0^3$.

- **Trajectory Tracking & Manual 3D Target**
  - Built-in 3D trajectory patterns: **Infinity ($\infty$)**, **Circle**, **Square**, and **3D Helix** with adjustable radius, angular speed $\omega$, and plane elevation $Z$.
  - **Manual Target** mode: Adjust target $(X, Y, Z)$ via coordinate sliders or drag the red target sphere directly inside the 3D viewport.

- **Real-Time Motion Graphs**
  - **Joint Angles ($q_1, q_2, q_3$)** plotted in degrees ($^\circ$).
  - **Cartesian Position ($X, Y, Z$)** comparing dashed target references against solid actual end-effector trajectories in meters.
  - **Joint Angular Velocities ($\dot{q}$)** and **Tracking Error (mm) & Manipulability Index ($|\det J|$)**.
  - Synchronized interactive crosshair across all charts to inspect exact values at any timestamp.

- **Denavit-Hartenberg Parameters & CSV Export**
  - Live-editable link dimensions ($d_1, a_2, a_3$) that dynamically update the 3D robot geometry, workspace boundary, DH parameters table, and $T_0^3$ matrix.
  - Export complete simulation telemetry (`t`, `q1..q3`, `dq1..dq3`, `target XYZ`, `actual XYZ`, `error`, `manipulability`) as a `.csv` file.

- **Bilingual Interface (ID / EN)**
  - Instant language switcher between **English** and **Indonesian** directly from the top toolbar.

---

## 3-DOF Kinematic Model (Standard DH Convention)

The simulator uses a **Z-Up** robotics coordinate frame with three revolute joints (*Base Yaw*, *Shoulder Pitch*, *Elbow Pitch*):

| Joint ($i$) | $a_i$ (m) | $d_i$ (m) | $\alpha_i$ (rad) | $\theta_i$ (variable) |
| :---: | :---: | :---: | :---: | :---: |
| **1** | $0$ | $d_1$ (`0.220` default) | $\pi/2$ | $q_1$ |
| **2** | $a_2$ (`0.420` default) | $0$ | $0$ | $q_2$ |
| **3** | $a_3$ (`0.360` default) | $0$ | $0$ | $q_3$ |

---

## Prerequisites

Make sure your environment has:

- **Node.js** `18.x` or newer (latest LTS recommended)
- **npm** (included with Node.js)
- **Git** (for cloning the repository)

Verify your installation:

```bash
node -v
npm -v
```

---

## Getting Started (Run Locally from Scratch)

1. **Clone the repository**

   ```bash
   git clone <YOUR_GITHUB_REPOSITORY_URL>
   cd <PROJECT_FOLDER_NAME>
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Start the development server**

   ```bash
   npm run dev
   ```

4. **Open in your browser**

   Navigate to:

   ```text
   http://localhost:3000
   ```

---

## Available Scripts (Build & Verification)

- **TypeScript type-check:**

  ```bash
  npm run lint
  ```

- **Build for production (`dist/`):**

  ```bash
  npm run build
  ```

- **Preview production build locally:**

  ```bash
  npm run preview
  ```

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite**
- **Three.js** (WebGL 3D Rendering & OrbitControls)
- **Tailwind CSS v4**
- **Lucide React**

---

<p align="center">
  Made by <strong>Bean Electronics Labs</strong>
</p>
