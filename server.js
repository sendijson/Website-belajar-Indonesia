// npm init -y && npm install express cors
// node server.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = 3000;
const DB = path.join(__dirname, "data.json");

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- DB sederhana ---
function load() {
  if (!fs.existsSync(DB)) return { siswa: [], pelanggaran: [], jawaban: [] };
  try { return JSON.parse(fs.readFileSync(DB, "utf8")); }
  catch { return { siswa: [], pelanggaran: [], jawaban: [] }; }
}
function save(db) {
  fs.writeFileSync(DB, JSON.stringify(db, null, 2));
}

// --- daftar siswa ---
app.post("/api/daftar", (req, res) => {
  const { nama, umur, kelas } = req.body || {};
  if (!nama || !umur || !kelas) return res.status(400).json({ ok: false, err: "lengkapi data" });
  const db = load();
  const id = "S" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const siswa = { id, nama: String(nama).slice(0, 60), umur: String(umur).slice(0, 3), kelas: String(kelas).slice(0, 20), mulai: Date.now() };
  db.siswa.push(siswa);
  save(db);
  res.json({ ok: true, siswa });
});

// --- lapor pelanggaran ---
app.post("/api/violation", (req, res) => {
  const { siswaId, nama, kelas, reason, violations } = req.body || {};
  if (!siswaId || !reason) return res.status(400).json({ ok: false, err: "data kurang" });
  const db = load();
  const s = db.siswa.find(x => x.id === siswaId);
  const rec = {
    t: Date.now(),
    siswaId,
    nama: s ? s.nama : (nama || "?"),
    kelas: s ? s.kelas : (kelas || "?"),
    reason: String(reason).slice(0, 120),
    violations: Number(violations) || 1
  };
  db.pelanggaran.push(rec);
  save(db);
  res.json({ ok: true });
});

// --- simpan jawaban (opsional) ---
app.post("/api/jawaban", (req, res) => {
  const { siswaId, answers, skor } = req.body || {};
  if (!siswaId) return res.status(400).json({ ok: false });
  const db = load();
  db.jawaban.push({ t: Date.now(), siswaId, answers, skor });
  save(db);
  res.json({ ok: true });
});

// --- dashboard guru ---
// sandi guru: ganti di sini
const GURU_PW = "guru2024";

app.post("/api/guru/login", (req, res) => {
  if ((req.body || {}).pw === GURU_PW) return res.json({ ok: true });
  res.status(401).json({ ok: false });
});

app.get("/api/guru/data", (req, res) => {
  if (req.headers["x-guru-pw"] !== GURU_PW) return res.status(401).json({ ok: false });
  const db = load();
  // rekap per siswa
  const rekap = {};
  for (const s of db.siswa) {
    rekap[s.id] = { ...s, total: 0, terakhir: null, alasan: [] };
  }
  for (const p of db.pelanggaran) {
    if (!rekap[p.siswaId]) rekap[p.siswaId] = { id: p.siswaId, nama: p.nama, kelas: p.kelas, umur: "?", mulai: null, total: 0, terakhir: null, alasan: [] };
    rekap[p.siswaId].total++;
    rekap[p.siswaId].terakhir = p.t;
    rekap[p.siswaId].alasan.push({ t: p.t, reason: p.reason });
  }
  res.json({
    ok: true,
    siswa: Object.values(rekap),
    pelanggaran: db.pelanggaran.slice(-200).reverse()
  });
});

app.listen(PORT, () => console.log("server jalan di http://localhost:" + PORT));