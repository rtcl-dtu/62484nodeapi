import express from 'express';
import multer from 'multer';
import { Pool } from 'pg';
import path from "node:path"; // øverst i filen
import cors from "cors";

function generateName(length) {
    const charSet = 'abcdefghijklmnopqrstuvwxyzæåøABCDEFGHIJKLMNOPQRSTUVWXYZÆÅØ ';
    return Array.from({ length }, () => charSet.charAt(Math.random() * charSet.length)).join('');
}

function generateCPR(length) {
    const charSet = '0123456789';
    return Array.from({ length }, () => charSet.charAt(Math.random() * charSet.length)).join('');
}



const app = express();
const port = 3000;

//const { Pool } = require('pg');
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2048 * 1024 }
});

app.use(cors());
app.use(express.json());
app.set("trust proxy", 1);
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

app.get("/", (req, res) => {
    var runpath = path.join(process.cwd(), "public/index.html")
    res.sendFile(runpath);
});

app.get("/nodeapi/status", async (req, res) => {
    try{
	const result = await pool.query(
	`SELECT cpr FROM patients`
	)
	const resultarray = result.rows.map( x=>x.cpr )
	console.log(resultarray)
	res.status(202).json({
	    cpr:resultarray
	});
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reach database' });
    }
});



app.post('/nodeapi/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No files uploaded' });
        }

	
        const data = JSON.parse(req.file.buffer.toString('utf8'));

        const {info,rawdata} = data;
	console.log(`metadata: ${JSON.stringify(info)}`);

	
        const result = await pool.query(
            `INSERT INTO patients
                (cpr, navn, ekg_raw)
             VALUES ($1, $2, $3)
             RETURNING cpr`,
            [generateCPR(9),generateName(18), rawdata]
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

export default app
