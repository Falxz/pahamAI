import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import multer from 'multer';
import OpenAI from 'openai';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 }, fileFilter: (_req, file, cb) => {
  const ok = /\.(pdf|docx|txt|png|jpe?g|webp)$/i.test(file.originalname);
  cb(ok ? null : new Error('Format file belum didukung.'), ok);
} });
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../public')));

const aiReady = () => Boolean(process.env.OPENROUTER_API_KEY);
const client = aiReady()
  ? new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1"
    })
  : null;
const system = `Kamu adalah PahamAI, tutor pendidikan Indonesia yang sabar dan teliti untuk pelajar SMP, SMA, dan SMK. Gunakan bahasa Indonesia sederhana namun akurat. Berpegang pada kisi-kisi dan teks sumber yang diberikan. Jangan mengarang cakupan materi atau mengklaim isi dokumen yang tidak terbaca. Jika konteks kurang, sebutkan keterbatasannya dan minta klarifikasi. Ajarkan proses berpikir, bukan hanya jawaban.`;
async function askAI(prompt, max_tokens = 4500) {
  if (!client) { const e = new Error('AI belum dikonfigurasi. Isi OPENAI_API_KEY di file .env untuk mengaktifkan AI sungguhan.'); e.status = 503; throw e; }
  const response = await client.chat.completions.create({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.35, max_tokens, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] });
  return response.choices?.[0]?.message?.content || 'AI tidak memberikan jawaban.';
}
app.get('/api/status', (_req, res) => res.json({ aiConfigured: aiReady(), mode: aiReady() ? 'ai' : 'demo' }));
app.post('/api/extract', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Pilih file terlebih dahulu.' });
    const ext = path.extname(req.file.originalname).toLowerCase(); let text = '';
    if (ext === '.pdf') text = (await pdf(req.file.buffer)).text;
    else if (ext === '.docx') text = (await mammoth.extractRawText({ buffer: req.file.buffer })).value;
    else if (ext === '.txt') text = req.file.buffer.toString('utf8');
    else return res.status(415).json({ error: 'Gambar diterima, tetapi OCR belum dipasang. Tempelkan teks hasil foto agar tidak ada materi yang salah terbaca.' });
    if (!text.trim()) return res.status(422).json({ error: 'Teks tidak ditemukan. File mungkin berupa scan; coba tempelkan teks kisi-kisinya.' });
    res.json({ text: text.slice(0, 30000), truncated: text.length > 30000 });
  } catch (e) { next(e); }
});
app.post('/api/analyze', async (req, res, next) => {
  try {
    const { syllabus, subject, grade, exam } = req.body;
    if (!syllabus?.trim()) return res.status(400).json({ error: 'Isi kisi-kisi terlebih dahulu.' });
    const result = await askAI(`Analisis kisi-kisi berikut. Kembalikan JSON valid saja dengan bentuk {"summary":"...","topics":[{"name":"...","subtopics":["..."],"keyConcepts":["..."],"unclear":false}],"studyChecklist":["..."],"clarifications":["..."]}. Jangan menambah topik yang tidak didukung sumber. Mata pelajaran: ${subject || 'belum diketahui'}; kelas: ${grade || 'belum diketahui'}; ujian: ${exam || 'belum diketahui'}. KISI-KISI:\n${syllabus}`, 3500);
    res.json({ result: parseJSON(result), mode: 'ai' });
  } catch (e) { next(e); }
});
app.post('/api/lesson', async (req, res, next) => {
  try {
    const { topic, syllabus, subject, grade, style = 'lengkap' } = req.body;
    if (!topic || !syllabus) return res.status(400).json({ error: 'Topik dan kisi-kisi diperlukan.' });
    const result = await askAI(`Buat modul belajar untuk topik "${topic}". Mata pelajaran ${subject || ''}, kelas ${grade || ''}. Gaya penjelasan: ${style}. Batasi pada konteks kisi-kisi. Susun dengan heading: gambaran besar, penjelasan bertahap dari dasar ke mendalam, istilah penting, contoh kontekstual, contoh soal dengan pembahasan langkah demi langkah, ringkasan, poin ujian, kesalahan umum, tips memahami. Jika ada hal yang tidak tercakup sumber, tandai sebagai pengayaan. KISI-KISI:\n${syllabus}`, 5000);
    res.json({ content: result, mode: 'ai' });
  } catch (e) { next(e); }
});
app.post('/api/tutor', async (req, res, next) => {
  try {
    const { question, topic, syllabus, lesson } = req.body;
    if (!question?.trim()) return res.status(400).json({ error: 'Tulis pertanyaan terlebih dahulu.' });
    const answer = await askAI(`Konteks kisi-kisi:\n${syllabus || ''}\nMateri aktif: ${topic || ''}\nPenjelasan yang tersedia:\n${lesson || ''}\nPertanyaan siswa: ${question}\nJawab sebagai tutor: jelaskan alasan dan langkah berpikir, gunakan analogi bila membantu, lalu beri satu pertanyaan cek pemahaman.`, 1800);
    res.json({ answer, mode: 'ai' });
  } catch (e) { next(e); }
});
app.post('/api/questions', async (req, res, next) => {
  try {
    const { syllabus, subject, grade, count = 10, type = 'Pilihan ganda', difficulty = 'Campuran', topics = [] } = req.body;
    const n = Math.min(100, Math.max(1, Number(count) || 10));
    if (!syllabus?.trim()) return res.status(400).json({ error: 'Kisi-kisi belum tersedia.' });
    const result = await askAI(`Buat tepat ${n} soal latihan. Mata pelajaran ${subject || ''}, kelas ${grade || ''}. Jenis: ${type}. Kesulitan: ${difficulty}. Fokus topik: ${topics.length ? topics.join(', ') : 'seluruh kisi-kisi'}. Kembalikan JSON valid saja berupa array objek: {"topic":"...","difficulty":"Mudah|Sedang|Sulit","type":"...","question":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","explanation":"...","whyOthers":"..."}. Untuk pilihan ganda kompleks, siswa dapat memilih lebih dari satu opsi: answer harus berupa array huruf, misalnya ["A","C"]. Untuk benar/salah gunakan options ["Benar","Salah"] dan answer "Benar" atau "Salah". Untuk isian/esai, answer berupa string dan options []. Soal harus bervariasi, tidak duplikat, jawaban akurat, relevan dengan kisi-kisi. Jangan sertakan topik di luar sumber. KISI-KISI:\n${syllabus}`, 9000);
    const questions = parseJSON(result);
    if (!Array.isArray(questions) || questions.length !== n) return res.status(502).json({ error: `AI mengembalikan ${Array.isArray(questions) ? questions.length : 0} soal, bukan ${n}. Coba lagi.` });
    res.json({ questions, mode: 'ai' });
  } catch (e) { next(e); }
});
function parseJSON(s) { const clean = String(s).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim(); const a = clean.indexOf('['), o = clean.indexOf('{'); const start = a >= 0 && (o < 0 || a < o) ? a : o; const end = clean.lastIndexOf(start === a ? ']' : '}'); if (start < 0 || end < start) throw new Error('Format jawaban AI tidak valid. Coba lagi.'); return JSON.parse(clean.slice(start, end + 1)); }
app.use((err, _req, res, _next) => { console.error(err); res.status(err.status || 500).json({ error: err.message || 'Terjadi kesalahan pada server.' }); });
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`PahamAI berjalan di http://localhost:${port} | AI: ${aiReady() ? 'aktif' : 'demo'}`));
