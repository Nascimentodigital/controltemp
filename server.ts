import express from 'express';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database('readings.db');

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dataHora TEXT NOT NULL,
    ruaSetor TEXT NOT NULL,
    equipamento TEXT NOT NULL,
    tempAtual REAL NOT NULL,
    tempMax REAL NOT NULL,
    tempMin REAL NOT NULL,
    umidade REAL NOT NULL,
    status TEXT NOT NULL,
    responsavel TEXT NOT NULL,
    observacao TEXT,
    acaoCorretiva TEXT,
    tratativaConcluida INTEGER DEFAULT 0
  )
`);

// Seed initial data if empty
const count = db.prepare('SELECT count(*) as count FROM readings').get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare(`
    INSERT INTO readings (dataHora, ruaSetor, equipamento, tempAtual, tempMax, tempMin, umidade, status, responsavel, observacao, tratativaConcluida)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const initialData = [
    ['2024-03-03T08:00:00', 'Rua A - Setor 01', 'Geladeira 01', 22.5, 23.0, 21.8, 45, 'Padrão', 'João Silva', 'Operação normal', 1],
    ['2024-03-03T09:30:00', 'Rua B - Setor 02', 'Freezer 05', 32.1, 33.5, 31.0, 25, 'Fora do Padrão', 'Maria Oliveira', 'Temperatura elevada detectada', 0]
  ];

  for (const row of initialData) {
    insert.run(...row);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get('/api/readings', (req, res) => {
    try {
      const readings = db.prepare('SELECT * FROM readings ORDER BY dataHora DESC').all();
      res.json(readings.map((r: any) => ({
        ...r,
        id: r.id.toString(),
        tratativaConcluida: Boolean(r.tratativaConcluida)
      })));
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch readings' });
    }
  });

  app.post('/api/readings', (req, res) => {
    try {
      const { dataHora, ruaSetor, equipamento, tempAtual, tempMax, tempMin, umidade, status, responsavel, observacao } = req.body;
      const info = db.prepare(`
        INSERT INTO readings (dataHora, ruaSetor, equipamento, tempAtual, tempMax, tempMin, umidade, status, responsavel, observacao, tratativaConcluida)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(dataHora, ruaSetor, equipamento, tempAtual, tempMax, tempMin, umidade, status, responsavel, observacao, 1);
      
      res.status(201).json({ id: info.lastInsertRowid.toString() });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to save reading' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
