// Fills the database with sample records. Run:  npm run seed   (this deletes existing data!)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Category = require('./models/Category');
const Book = require('./models/Book');
const Tx = require('./models/Transaction');
const Notification = require('./models/Notification');
const Setting = require('./models/Setting');
const Reservation = require('./models/Reservation');
const AuditLog = require('./models/AuditLog');
const Payment = require('./models/Payment');

const day = 86400000;
const ago = (n) => new Date(Date.now() - n * day);
const eod = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User, Category, Book, Tx, Notification, Setting, Reservation, AuditLog, Payment].map((m) => m.deleteMany({})));
  await Setting.create({ borrowDays: 14, maxBooks: 3, finePerDay: 5, maxRenewals: 2, renewDays: 7, holdDays: 2 });

  const catNames = ['Computer Science', 'Software Engineering', 'Programming', 'Networking', 'Cybersecurity', 'Artificial Intelligence', 'Mathematics', 'Business Studies', 'English Literature', 'Science', 'General Knowledge'];
  const cats = {};
  for (const n of catNames) cats[n] = (await Category.create({ name: n, description: `${n} books` }))._id;

  // [title, author, isbn, category, publisher, year, total copies, shelf]
  const B = [
    ['Clean Code', 'Robert C. Martin', '9780132350884', 'Programming', 'Prentice Hall', 2008, 4, 'PRG-A1'],
    ['Introduction to Algorithms', 'Thomas H. Cormen et al.', '9780262033848', 'Computer Science', 'MIT Press', 2009, 5, 'CS-A1'],
    ['Software Engineering', 'Ian Sommerville', '9780133943030', 'Software Engineering', 'Pearson', 2015, 5, 'SE-A1'],
    ["Software Engineering: A Practitioner's Approach", 'Roger S. Pressman', '9780078022128', 'Software Engineering', 'McGraw-Hill', 2014, 4, 'SE-A2'],
    ['Computer Networking: A Top-Down Approach', 'James Kurose, Keith Ross', '9780133594140', 'Networking', 'Pearson', 2016, 3, 'NET-A1'],
    ['Artificial Intelligence: A Modern Approach', 'Stuart Russell, Peter Norvig', '9780136042594', 'Artificial Intelligence', 'Pearson', 2009, 4, 'AI-A1'],
    ['The Pragmatic Programmer', 'Andrew Hunt, David Thomas', '9780135957059', 'Programming', 'Addison-Wesley', 2019, 3, 'PRG-A2'],
    ['Design Patterns', 'Erich Gamma et al.', '9780201633610', 'Software Engineering', 'Addison-Wesley', 1994, 3, 'SE-B1'],
    ['Database System Concepts', 'Abraham Silberschatz et al.', '9780078022159', 'Computer Science', 'McGraw-Hill', 2010, 4, 'CS-A2'],
    ['Operating System Concepts', 'Abraham Silberschatz et al.', '9781118063330', 'Computer Science', 'Wiley', 2012, 4, 'CS-A3'],
    ['Computer Networks', 'Andrew S. Tanenbaum', '9780132126953', 'Networking', 'Prentice Hall', 2010, 3, 'NET-A2'],
    ['Cryptography and Network Security', 'William Stallings', '9780134444284', 'Cybersecurity', 'Pearson', 2016, 3, 'SEC-A1'],
    ["The Web Application Hacker's Handbook", 'Dafydd Stuttard, Marcus Pinto', '9781118026472', 'Cybersecurity', 'Wiley', 2011, 2, 'SEC-A2'],
    ['Discrete Mathematics and Its Applications', 'Kenneth H. Rosen', '9780073383095', 'Mathematics', 'McGraw-Hill', 2011, 5, 'MTH-A1'],
    ['Calculus', 'James Stewart', '9781285740621', 'Mathematics', 'Cengage', 2015, 4, 'MTH-A2'],
    ['Principles of Marketing', 'Philip Kotler, Gary Armstrong', '9780134492513', 'Business Studies', 'Pearson', 2017, 3, 'BUS-A1'],
    ['Hamlet', 'William Shakespeare', '9780743477123', 'English Literature', 'Simon & Schuster', 2003, 2, 'ENG-A1'],
    ['Physics for Scientists and Engineers', 'Raymond A. Serway', '9781337553292', 'Science', 'Cengage', 2018, 3, 'SCI-A1'],
    ['Python Crash Course', 'Eric Matthes', '9781593279288', 'Programming', 'No Starch Press', 2019, 4, 'PRG-B1'],
    ['Machine Learning', 'Tom M. Mitchell', '9780070428072', 'Artificial Intelligence', 'McGraw-Hill', 1997, 2, 'AI-A2'],
    ['Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', '9780062316097', 'General Knowledge', 'Harper', 2015, 3, 'GK-A1'],
  ];
  const books = [];
  for (const [title, author, isbn, cat, publisher, year, total, location] of B) {
    books.push(await Book.create({ title, author, isbn, category: cats[cat], publisher, publicationYear: year, totalCopies: total, availableCopies: total, location,
      description: `${title} by ${author}. A standard university reference for ${cat} students.` }));
  }

  // Starter accounts
  const admin = await User.create({ name: 'Library Administrator', email: 'admin@diu-library.test', password: 'Admin@123', role: 'admin', department: 'Library' });
  const libs = [];
  libs.push(await User.create({ name: 'Farhana Akter', email: 'librarian1@diu-library.test', password: 'Lib@1234', role: 'librarian', department: 'Library' }));
  libs.push(await User.create({ name: 'Imran Hossain', email: 'librarian2@diu-library.test', password: 'Lib@1234', role: 'librarian', department: 'Library' }));
  const sData = [['Rahim Uddin', '221-35-1001', 'student1', 'Software Engineering', '35'], ['Nusrat Jahan', '221-35-1002', 'student2', 'Software Engineering', '35'],
    ['Tanvir Ahmed', '221-15-2003', 'student3', 'Computer Science & Engineering', '36'], ['Sadia Islam', '222-35-1004', 'student4', 'Software Engineering', '37'], ['Mehedi Hasan', '222-15-2005', 'student5', 'Computer Science & Engineering', '37']];
  const st = [];
  for (const [name, studentId, e, department, batch] of sData) st.push(await User.create({ name, studentId, email: `${e}@diu-library.test`, password: 'Student@123', role: 'student', department, batch }));

  const bk = (t) => books.find((b) => b.title === t);
  // [student idx, book title, issued N days ago, returned N days ago | null]
  const T = [
    [0, 'Clean Code', 5, null], [0, 'Introduction to Algorithms', 30, 20], [0, 'Python Crash Course', 60, 50],
    [1, 'Software Engineering', 25, null],           // overdue (due 11 days ago)
    [1, 'Design Patterns', 45, 35], [1, 'Database System Concepts', 75, 65],
    [2, 'Computer Networks', 20, null],              // overdue (due 6 days ago)
    [2, 'Python Crash Course', 12, null],            // due soon (in 2 days)
    [2, 'Calculus', 100, 90],
    [3, 'Artificial Intelligence: A Modern Approach', 40, 20], // returned late -> fine
    [3, 'Machine Learning', 80, 70], [3, 'Hamlet', 120, 110],
    [4, 'The Pragmatic Programmer', 8, null], [4, 'Operating System Concepts', 55, 45], [4, 'Sapiens: A Brief History of Humankind', 95, 85],
    [0, 'Discrete Mathematics and Its Applications', 130, 120], [1, 'Principles of Marketing', 150, 140], [2, 'Cryptography and Network Security', 160, 150],
  ];
  for (const [si, title, issuedAgo, returnedAgo] of T) {
    const book = bk(title), issueDate = ago(issuedAgo), dueDate = eod(new Date(issueDate.getTime() + 14 * day));
    const tx = { student: st[si]._id, book: book._id, issueDate, dueDate, issuedBy: libs[0]._id };
    if (returnedAgo !== null) {
      tx.status = 'returned'; tx.returnDate = ago(returnedAgo); tx.returnedBy = libs[0]._id;
      tx.fineAmount = Math.max(0, Math.ceil((tx.returnDate - dueDate) / day)) * 5;
      tx.fineStatus = tx.fineAmount > 0 ? 'unpaid' : 'none';
    } else await Book.updateOne({ _id: book._id }, { $inc: { availableCopies: -1 } });
    await Tx.create(tx);
  }
  for (const b of books) await Book.syncStatus(b._id);

  await Notification.create([
    { user: st[0]._id, type: 'issue', message: '"Clean Code" was issued to you. Due in 9 days.' },
    { user: st[1]._id, type: 'overdue', message: '"Software Engineering" is overdue. Please return it.' },
    { user: st[2]._id, type: 'due', message: '"Python Crash Course" is due soon.' },
    { user: st[3]._id, type: 'return', message: '"Artificial Intelligence: A Modern Approach" was returned. Fine: Tk 30.' },
  ]);

  // A reserved book: every copy of 'Hamlet' is out, Rahim is waiting
  const hamlet = bk('Hamlet');
  await Tx.create([{ student: st[3]._id, book: hamlet._id, issueDate: ago(3), dueDate: eod(new Date(Date.now() + 11 * day)), issuedBy: libs[0]._id }, { student: st[4]._id, book: hamlet._id, issueDate: ago(2), dueDate: eod(new Date(Date.now() + 12 * day)), issuedBy: libs[0]._id }]);
  await Book.updateOne({ _id: hamlet._id }, { availableCopies: 0 }); await Book.syncStatus(hamlet._id);
  await Reservation.create({ student: st[0]._id, book: hamlet._id });

  console.log('Seed complete: 11 categories, 21 books, 1 admin, 2 librarians, 5 students, 20 transactions, 1 reservation');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
