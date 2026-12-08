import { Link } from 'react-router-dom';
import { Clock, BookMarked, Coins } from 'lucide-react';
import { useApi } from '../../api/axios';

export default function About() {
  const { data } = useApi('/settings');
  const s = data?.settings;
  const rules = [
    [BookMarked, 'Borrowing limit', s ? `${s.maxBooks} books at a time` : '...'],
    [Clock, 'Loan period', s ? `${s.borrowDays} days` : '...'],
    [Coins, 'Late fine', s ? `Tk ${s.finePerDay} per overdue day` : '...'],
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-bold sm:text-4xl">About the library</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-600">
        This online system helps students find books, see how many copies are free, and track what they have borrowed. Librarians record every issue and return in the system, which keeps availability and due dates accurate.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {rules.map(([Icon, t, v]) => (
          <div key={t} className="card p-5"><Icon className="text-accent-600" /><p className="mt-3 text-sm text-slate-500">{t}</p><p className="text-lg font-bold text-brand-800">{v}</p></div>
        ))}
      </div>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div><h2 className="text-xl font-bold">How borrowing works</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-600">
            <li>Create a student account and log in.</li><li>Search the catalogue and check that a copy is available.</li>
            <li>Visit the library desk. A librarian issues the book to your Student ID.</li><li>Return it on or before the due date to avoid fines.</li>
          </ol></div>
        <div><h2 className="text-xl font-bold">What you can do online</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
            <li>Search by title, author or ISBN, and filter by subject.</li><li>See your current loans, due dates and any overdue fines.</li><li>Read notifications about issues, returns and reminders.</li>
          </ul></div>
      </div>
      <Link to="/books" className="btn-primary mt-8">Browse the catalogue</Link>
    </div>
  );
}
