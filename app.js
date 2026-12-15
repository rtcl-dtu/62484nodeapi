import express from 'express';
import multer from 'multer';
import { Pool } from 'pg';



const app = express();
const port = 3000;
//const { Pool } = require('pg');
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2048 * 1024 }
});

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

app.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

	
        const data = JSON.parse(req.file.buffer.toString('utf8'));

        const {info,rawdata} = data;
	console.log(`metadata: ${info}`);

	
        const result = await pool.query(
            `INSERT INTO patients
                (cpr, navn, ekg_raw)
             VALUES ($1, $2, $3)
             RETURNING cpr`,
            ["131313","fakename", rawdata]
        );

        res.status(201).json({
            cpr: result.rows[0].cpr
        });

    } catch (err) {
        if (err instanceof SyntaxError) {
            return res.status(400).json({ error: 'Invalid JSON' });
        }

        console.error(err);
        res.status(500).json({ error: 'Upload failed' });
    }
});



app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
    
});
