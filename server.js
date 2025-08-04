const express = require('express');
const db = require('./database.js');
const app = express();
const port = process.env.PORT || 3000;

// --- ตั้งค่าระบบ ---
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public')); // สำหรับใช้งานไฟล์ CSS

// --- เส้นทางสำหรับนักเรียน ---

// หน้าล็อกอิน
app.get('/', (req, res) => res.render('login', { error: null }));

// จัดการการล็อกอิน
app.post('/login', (req, res) => {
    const sql = "SELECT * FROM students WHERE student_id = ?";
    db.get(sql, [req.body.student_id], (err, student) => {
        if (student) {
            res.redirect(`/dashboard/${student.id}`);
        } else {
            res.render('login', { error: 'รหัสประจำตัวไม่ถูกต้อง' });
        }
    });
});

// หน้าแดชบอร์ดของนักเรียน
app.get('/dashboard/:id', (req, res) => {
    const studentSql = "SELECT * FROM students WHERE id = ?";
    db.get(studentSql, [req.params.id], (err, student) => {
        if (!student) return res.redirect('/');
        db.all("SELECT * FROM quizzes", [], (err, quizzes) => {
            res.render('dashboard', { student: student, quizzes: quizzes || [] });
        });
    });
});

// --- เส้นทางสำหรับทำแบบทดสอบ ---

// เริ่มทำแบบทดสอบ (ล้างคำตอบเก่า)
app.get('/quiz/start/:quiz_id/student/:student_id', (req, res) => {
    const { quiz_id, student_id } = req.params;
    const sql = "DELETE FROM student_answers WHERE quiz_id = ? AND student_id = ?";
    db.run(sql, [quiz_id, student_id], () => {
        res.redirect(`/quiz/take/${quiz_id}/student/${student_id}/question/0`);
    });
});

// แสดงคำถามแต่ละข้อ
app.get('/quiz/take/:quiz_id/student/:student_id/question/:question_number', (req, res) => {
    const { quiz_id, student_id, question_number } = req.params;
    const qNum = parseInt(question_number, 10);
    const quizSql = "SELECT * FROM quizzes WHERE id = ?";
    const questionsSql = "SELECT * FROM questions WHERE quiz_id = ?";
    db.get(quizSql, [quiz_id], (err, quiz) => {
        db.all(questionsSql, [quiz_id], (err, questions) => {
            if (qNum < questions.length) {
                const currentQuestion = questions[qNum];
                res.render('quiz_take', { quiz, student_id, question: currentQuestion, questionNumber: qNum, totalQuestions: questions.length });
            } else {
                res.redirect(`/quiz/result/${quiz_id}/student/${student_id}`);
            }
        });
    });
});

// รับคำตอบจากนักเรียน
app.post('/quiz/submit_answer', (req, res) => {
    const { quiz_id, student_id, question_id, question_number, selected_answer } = req.body;
    const qNum = parseInt(question_number, 10);
    const sql = "SELECT correct_answer FROM questions WHERE id = ?";
    db.get(sql, [question_id], (err, question) => {
        const is_correct = (question.correct_answer === selected_answer) ? 1 : 0;
        const insertSql = "INSERT INTO student_answers (student_id, quiz_id, question_id, selected_answer, is_correct) VALUES (?, ?, ?, ?, ?)";
        db.run(insertSql, [student_id, quiz_id, question_id, selected_answer, is_correct], () => {
            res.redirect(`/quiz/take/${quiz_id}/student/${student_id}/question/${qNum + 1}`);
        });
    });
});

// แสดงผลคะแนน
app.get('/quiz/result/:quiz_id/student/:student_id', (req, res) => {
    const { quiz_id, student_id } = req.params;
    const scoreSql = "SELECT COUNT(*) as score FROM student_answers WHERE quiz_id = ? AND student_id = ? AND is_correct = 1";
    const totalSql = "SELECT COUNT(*) as total FROM questions WHERE quiz_id = ?";
    const quizSql = "SELECT * FROM quizzes WHERE id = ?";
    db.get(scoreSql, [quiz_id, student_id], (err, result) => {
        db.get(totalSql, [quiz_id], (err, total) => {
            db.get(quizSql, [quiz_id], (err, quiz) => {
                res.render('quiz_result', { quiz, student_id, score: result.score, totalQuestions: total.total });
            });
        });
    });
});

// --- เส้นทางสำหรับคุณครู (จัดการนักเรียน) ---
app.get('/admin', (req, res) => {
    db.all("SELECT * FROM students ORDER BY student_id ASC", [], (err, students) => {
        res.render('admin', { students: students || [] });
    });
});

app.post('/add_student', (req, res) => {
    const { student_id, full_name } = req.body;
    db.run("INSERT INTO students (student_id, full_name) VALUES (?, ?)", [student_id, full_name], () => res.redirect('/admin'));
});

app.post('/delete_student', (req, res) => {
    db.run("DELETE FROM students WHERE id = ?", req.body.id, () => res.redirect('/admin'));
});

// --- เส้นทางสำหรับคุณครู (จัดการแบบทดสอบ) ---
app.get('/admin/quizzes', (req, res) => {
    db.all("SELECT * FROM quizzes", [], (err, quizzes) => {
        res.render('admin_quizzes', { quizzes: quizzes || [] });
    });
});

app.post('/admin/add_quiz', (req, res) => {
    db.run("INSERT INTO quizzes (title) VALUES (?)", [req.body.title], () => res.redirect('/admin/quizzes'));
});

app.get('/admin/quiz/:id', (req, res) => {
    const quizSql = "SELECT * FROM quizzes WHERE id = ?";
    const questionsSql = "SELECT * FROM questions WHERE quiz_id = ?";
    db.get(quizSql, [req.params.id], (err, quiz) => {
        if (!quiz) return res.redirect('/admin/quizzes');
        db.all(questionsSql, [req.params.id], (err, questions) => {
            res.render('admin_quiz_detail', { quiz: quiz, questions: questions || [] });
        });
    });
});

app.post('/admin/quiz/:id/add_question', (req, res) => {
    const quizId = req.params.id;
    const { question_text, option_a, option_b, option_c, option_d, correct_answer } = req.body;
    const sql = "INSERT INTO questions (quiz_id, question_text, option_a, option_b, option_c, option_d, correct_answer) VALUES (?, ?, ?, ?, ?, ?, ?)";
    db.run(sql, [quizId, question_text, option_a, option_b, option_c, option_d, correct_answer], () => {
        res.redirect(`/admin/quiz/${quizId}`);
    });
});

// --- เริ่มการทำงานของเซิร์ฟเวอร์ ---
app.listen(port, () => {
    console.log(`เซิร์ฟเวอร์พร้อมทำงานที่ http://localhost:${port}`);
});