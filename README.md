<p align="center">
  <img src="public/assets/aistudio/bean_ee501aef.png" alt="Bean Electronics Labs" width="320" />
</p>

# Bean Electronics Labs : 3 DOF Kinematics Robot Arm Simulator

Simulator kinematika maju (*Forward Kinematics*) dan kinematika balik (*Inverse Kinematics*) interaktif untuk robot lengan artikulasi **3-DOF (RRR)** berbasis web, dilengkapi visualisasi 3D *real-time* (Three.js) dan grafik pergerakan sudut sendi serta posisi Kartesian ($X, Y, Z$) bergaya laboratorium teknik.

---

## Fitur Utama

- **Visualisasi 3D Interaktif (Three.js)**
  - Model robot lengan artikulasi 3-DOF prosedural lengkap dengan base pedestal, aktuator bahu/siku, dan *end-effector* beserta triad sumbu lokal (**X** Merah, **Y** Hijau, **Z** Biru).
  - Kotak batas koordinat 3D ($X, Y, Z$ dalam meter) bergaya plot ilmiah lengkap dengan jejak lintasan aktual, kurva referensi putus-putus, *toggle* sumbu DH per sendi, dan selubung *workspace* robot.
  - Kontrol kamera bebas (*orbit*, *zoom*, *pan*) serta *preset* kamera cepat (**Isometrik**, **Atas XY**, **Samping XZ**, **Depan YZ**).

- **Dual Mode Kinematika & Solver IK**
  - **Inverse Kinematics (IK)**:
    - **Newton-Raphson (Damped Least-Squares / Levenberg-Marquardt)** berbasis matriks Jacobian $3 \times 3$ yang stabil di dekat titik singularitas, lengkap dengan pembacaan jumlah iterasi dan error konvergensi.
    - **Analitik Tertutup (*Closed-Form*)** dengan pilihan konfigurasi cabang siku **Elbow-Up** atau **Elbow-Down**.
  - **Forward Kinematics (FK)**: Kontrol sudut sendi $q_1, q_2, q_3$ secara langsung melalui slider untuk mengamati perubahan posisi *end-effector* dan matriks transformasi homogen $T_0^3$.

- **Pelacakan Lintasan & Target Manual**
  - Pola lintasan otomatis: **Infinity ($\infty$)**, **Lingkaran**, **Persegi**, dan **Helix 3D** dengan pengaturan radius, kecepatan sudut $\omega$, dan ketinggian bidang $Z$.
  - Mode **Target Manual**: Geser posisi target $(X, Y, Z)$ melalui slider koordinat atau seret langsung bola target merah di dalam viewport 3D.

- **Grafik Gerakan Real-Time**
  - **Sudut Sendi ($q_1, q_2, q_3$)** dalam satuan derajat ($^\circ$).
  - **Posisi Kartesian ($X, Y, Z$)** membandingkan kurva target (garis putus-putus) terhadap posisi aktual (garis solid) dalam meter.
  - **Kecepatan Sudut Sendi ($\dot{q}$)** serta grafik **Error Pelacakan (mm) & Indeks Manipulabilitas ($|\det J|$)**.
  - *Crosshair* interaktif di seluruh kanal grafik untuk membaca nilai pasti pada setiap detik waktu simulasi.

- **Parameter Denavit-Hartenberg & Ekspor Data**
  - Pengaturan panjang link robot ($d_1, a_2, a_3$) secara *real-time* yang otomatis memperbarui model 3D, batas *workspace*, tabel DH, dan matriks transformasi $T_0^3$.
  - Ekspor riwayat simulasi lengkap (`t`, `q1..q3`, `dq1..dq3`, `target XYZ`, `actual XYZ`, `error`, `manipulability`) ke file `.csv`.

---

## Model Kinematika 3-DOF (Standard DH)

Simulator ini menggunakan konvensi koordinat **Z-Up** dengan tiga sendi rotasi (*Base Yaw*, *Shoulder Pitch*, *Elbow Pitch*):

| Sendi ($i$) | $a_i$ (m) | $d_i$ (m) | $\alpha_i$ (rad) | $\theta_i$ (variabel) |
| :---: | :---: | :---: | :---: | :---: |
| **1** | $0$ | $d_1$ (`0.220` default) | $\pi/2$ | $q_1$ |
| **2** | $a_2$ (`0.420` default) | $0$ | $0$ | $q_2$ |
| **3** | $a_3$ (`0.360` default) | $0$ | $0$ | $q_3$ |

---

## Prasyarat Sistem

Pastikan perangkat Anda sudah terpasang:

- **Node.js** versi `18.x` atau lebih baru (disarankan versi LTS terbaru)
- **npm** (biasanya sudah terpasang otomatis bersama Node.js)
- **Git** (untuk meng-clone repositori)

Cek versi Node.js dan npm melalui terminal:

```bash
node -v
npm -v
```

---

## Cara Menjalankan Simulator dari Awal

1. **Clone repositori dari GitHub**

   ```bash
   git clone <URL_REPOSITORI_GITHUB_ANDA>
   cd <NAMA_FOLDER_PROYEK>
   ```

2. **Install seluruh dependensi**

   ```bash
   npm install
   ```

3. **Jalankan server development**

   ```bash
   npm run dev
   ```

4. **Buka aplikasi di browser**

   Setelah server berjalan, buka browser (Chrome, Edge, atau Firefox) dan kunjungi alamat:

   ```text
   http://localhost:3000
   ```

---

## Perintah Lainnya (Build & Verifikasi)

- **Pemeriksaan tipe TypeScript:**

  ```bash
  npm run lint
  ```

- **Build versi produksi (`dist/`):**

  ```bash
  npm run build
  ```

- **Pratinjau hasil build produksi secara lokal:**

  ```bash
  npm run preview
  ```

---

## Teknologi yang Digunakan

- **React 19** + **TypeScript**
- **Vite**
- **Three.js** (WebGL 3D Rendering & OrbitControls)
- **Tailwind CSS v4**
- **Lucide React**

---

<p align="center">
  Dibuat oleh <strong>Bean Electronics Labs</strong>
</p>
