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
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2048 * 1024 }
});

app.use(cors());
app.use(express.json());
//app.set("trust proxy", 1);

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

app.get("/", (req, res) => {
    var runpath = path.join(process.cwd(), "public/index.html")
    res.sendFile(runpath);
});

//todo:app.get(/nodeapi/:id)
//should fetch stuff from the flask api as per the id
//ideally pass a recalculate flag

app.get("/nodeapi/process_:id", async (req, res) => {
    //GET this endpoint to trigger send data to the signal generation API in python
    // calling /process_N retrieves the data stored in the database by the nodeapi/upload endpoint
    // passes it to the python API over http
    // where it gets processed and sent back, also as a json file    
    // the contents of this new json file finally put into the database.
    const id = req.params.id
    console.log(id)
    try{
	var result = await pool.query(
	`SELECT * FROM patients where id=$1 LIMIT 1`,[id]
	)}
	//console.log(result.rows[0].ekg_raw)    
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reach database' });
        }

    const payload = {
	"id":id,
	"data":result.rows[0].ekg_raw
    }
    console.log(payload)
    try{
	var outgoing = new Request("https://62484flaskapi.vercel.app/flaskapi/process", {
	    method: "POST",
	    headers: {"Content-Type": "application/json"},
	    body: JSON.stringify(payload)
	});
	var incoming = await fetch(outgoing);	
        var in_json = await incoming.json()
	//console.log(incoming)
	//res.status(200).json(in_json);
	//console.log(in_json)
	//console.log(in_json.ekg_filtered)
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reach Flask API' });
    }
    try{
	var update = await pool.query(`UPDATE patients SET ekg_filtered=$1 WHERE id=$2 RETURNING id;`,
				      [in_json.ekg_filtered,id])
        }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reach database' });
        }
    console.log(update.rows[0].id)
    //todo: put a proper redirect here
    res.status(200).send("done, check id page");

});



app.get("/nodeapi/id:id", async (req, res) => {
    try{
	const id = req.params.id
	const result = await pool.query(
	`SELECT * FROM patients where id=$1 LIMIT 1`,[id]
	)
	//todo: make this formatted 
	res.status(202).json(result.rows[0]);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reach database' });
    }
});

app.get("/nodeapi/status", async (req, res) => {
    try{
	//todo:status page that doesnt leak a user
	const result = await pool.query(
	`SELECT cpr FROM patients`
	)
	const resultarray = result.rows.map( x=>x.cpr )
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
