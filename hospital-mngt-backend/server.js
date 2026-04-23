const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// MySQL Database Connection
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
    port: 3306
});

// Connect to MySQL
db.connect((err) => {
    if (err) {
        console.error('❌ Database connection failed:', err.message);
        return;
    }
    console.log('✅ Connected to MySQL database');
});

// ============= API ROUTES =============

// Get all patients
app.get('/api/patients', (req, res) => {
    const query = 'SELECT * FROM patients ORDER BY created_at DESC';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Get single patient by ID
app.get('/api/patients/:id', (req, res) => {
    const query = 'SELECT * FROM patients WHERE id = ?';
    db.query(query, [req.params.id], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (results.length === 0) {
            return res.status(404).json({ message: 'Patient not found' });
        }
        res.json(results[0]);
    });
});

// Add new patient
app.post('/api/patients', (req, res) => {
    const { name, gender, age, dob, address, disease, doctor, blood, phone, email } = req.body;
    
    const query = `INSERT INTO patients (name, gender, age, dob, address, disease, doctor, blood, phone, email) 
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    
    db.query(query, [name, gender, age, dob, address, disease, doctor, blood, phone, email], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ 
            id: result.insertId, 
            message: 'Patient added successfully',
            patient: { id: result.insertId, name, gender, age, dob, address, disease, doctor, blood }
        });
    });
});

// Update patient
app.put('/api/patients/:id', (req, res) => {
    const { name, gender, age, dob, address, disease, doctor, blood, phone, email } = req.body;
    const query = `UPDATE patients SET name=?, gender=?, age=?, dob=?, address=?, disease=?, doctor=?, blood=?, phone=?, email=? WHERE id=?`;
    
    db.query(query, [name, gender, age, dob, address, disease, doctor, blood, phone, email, req.params.id], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Patient not found' });
        }
        res.json({ message: 'Patient updated successfully' });
    });
});

// Delete patient
app.delete('/api/patients/:id', (req, res) => {
    const query = 'DELETE FROM patients WHERE id = ?';
    db.query(query, [req.params.id], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Patient not found' });
        }
        res.json({ message: 'Patient deleted successfully' });
    });
});

// Search patients
app.get('/api/patients/search/:term', (req, res) => {
    const term = `%${req.params.term}%`;
    const query = 'SELECT * FROM patients WHERE name LIKE ? OR disease LIKE ? OR doctor LIKE ?';
    db.query(query, [term, term, term], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Get all doctors
app.get('/api/doctors', (req, res) => {
    const query = 'SELECT * FROM doctors ORDER BY name';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Add doctor
app.post('/api/doctors', (req, res) => {
    const { name, specialization, phone, email, available } = req.body;
    const query = 'INSERT INTO doctors (name, specialization, phone, email, available) VALUES (?, ?, ?, ?, ?)';
    db.query(query, [name, specialization, phone, email, available], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ id: result.insertId, message: 'Doctor added successfully' });
    });
});

// Get all appointments
app.get('/api/appointments', (req, res) => {
    const query = `SELECT a.*, p.name as patient_name, d.name as doctor_name 
                   FROM appointments a 
                   JOIN patients p ON a.patient_id = p.id 
                   JOIN doctors d ON a.doctor_id = d.id 
                   ORDER BY a.date DESC`;
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Get today's appointments
app.get('/api/appointments/today', (req, res) => {
    const query = `SELECT a.*, p.name as patient_name, d.name as doctor_name, d.specialization
                   FROM appointments a 
                   JOIN patients p ON a.patient_id = p.id 
                   JOIN doctors d ON a.doctor_id = d.id 
                   WHERE DATE(a.date) = CURDATE() 
                   ORDER BY a.date ASC`;
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Add appointment
app.post('/api/appointments', (req, res) => {
    const { patient_id, doctor_id, date, time, status, reason } = req.body;
    const datetime = `${date} ${time}`;
    const query = 'INSERT INTO appointments (patient_id, doctor_id, date, status, reason) VALUES (?, ?, ?, ?, ?)';
    db.query(query, [patient_id, doctor_id, datetime, status, reason], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ id: result.insertId, message: 'Appointment scheduled successfully' });
    });
});

// Get dashboard statistics
app.get('/api/stats', (req, res) => {
    const queries = {
        totalPatients: 'SELECT COUNT(*) as count FROM patients',
        totalDoctors: 'SELECT COUNT(*) as count FROM doctors',
        todayAppointments: 'SELECT COUNT(*) as count FROM appointments WHERE DATE(date) = CURDATE()',
        totalRevenue: 'SELECT COALESCE(SUM(amount), 0) as total FROM billing WHERE MONTH(date) = MONTH(CURDATE())',
        admittedPatients: 'SELECT COUNT(*) as count FROM patients WHERE status = "admitted"'
    };
    
    Promise.all([
        new Promise((resolve, reject) => db.query(queries.totalPatients, (err, res) => err ? reject(err) : resolve(res[0].count))),
        new Promise((resolve, reject) => db.query(queries.totalDoctors, (err, res) => err ? reject(err) : resolve(res[0].count))),
        new Promise((resolve, reject) => db.query(queries.todayAppointments, (err, res) => err ? reject(err) : resolve(res[0].count))),
        new Promise((resolve, reject) => db.query(queries.totalRevenue, (err, res) => err ? reject(err) : resolve(res[0].total))),
        new Promise((resolve, reject) => db.query(queries.admittedPatients, (err, res) => err ? reject(err) : resolve(res[0].count)))
    ]).then(([totalPatients, totalDoctors, todayAppointments, totalRevenue, admittedPatients]) => {
        res.json({ totalPatients, totalDoctors, todayAppointments, totalRevenue, admittedPatients });
    }).catch(err => {
        res.status(500).json({ error: err.message });
    });
});

// Billing routes
app.get('/api/billing', (req, res) => {
    const query = 'SELECT * FROM billing ORDER BY date DESC';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

app.post('/api/billing', (req, res) => {
    const { patient_id, amount, description, status } = req.body;
    const query = 'INSERT INTO billing (patient_id, amount, description, status, date) VALUES (?, ?, ?, ?, NOW())';
    db.query(query, [patient_id, amount, description, status], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ id: result.insertId, message: 'Bill created successfully' });
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 API endpoints ready at http://localhost:${PORT}/api`);
});