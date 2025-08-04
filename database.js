const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./classroom.db', (err) => {
    if (err) {
        return console.error(err.message);
    }
    console.log('เชื่อมต่อกับฐานข้อมูล classroom.db สำเร็จ');
});

db.run(`CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT UNIQUE NOT NULL, full_name TEXT NOT NULL)`);
db.run(`CREATE TABLE IF NOT EXISTS quizzes (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL)`);
db.run(`CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY AUTOINCREMENT, quiz_id INTEGER, question_text TEXT, option_a TEXT, option_b TEXT, option_c TEXT, option_d TEXT, correct_answer TEXT)`);
db.run(`CREATE TABLE IF NOT EXISTS student_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER, quiz_id INTEGER, question_id INTEGER, selected_answer TEXT, is_correct INTEGER)`);

module.exports = db;