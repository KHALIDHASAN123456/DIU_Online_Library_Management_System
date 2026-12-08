import { useState } from 'react';
import { Upload, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api/axios';
import { Modal } from './ui';

const CONFIG = {
  books: {
    title: 'Import books from CSV', url: '/books/import', sample: 'sample-books.csv',
    columns: 'Required: Title, Author, ISBN, Category, Copies. Optional: Publisher, Year, Location, Description, Cover.',
    example: 'Title,Author,ISBN,Category,Copies,Publisher,Year,Location\nClean Architecture,Robert C. Martin,9780134494166,Software Engineering,3,Pearson,2017,SE-C1\n',
    note: 'Books whose ISBN already exists are skipped. New category names are created.',
  },
  students: {
    title: 'Import students from CSV', url: '/users/import', sample: 'sample-students.csv',
    columns: 'Required: Name, Student ID, Email. Optional: Department, Batch, Password.',
    example: 'Name,Student ID,Email,Department,Batch,Password\nAyesha Rahman,231-35-1001,ayesha@example.com,Software Engineering,38,\n',
    note: 'Students with no Password column value get a temporary password, shown once after the import.',
  },
};

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
};

// Two steps: "Check file" (nothing is saved) then "Import". kind = 'books' | 'students'
export default function ImportCsv({ kind, onClose, onDone }) {
  const cfg = CONFIG[kind];
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 900 * 1024) return toast.error('File is too large (limit about 900 KB)');
    setFileName(file.name); setResult(null); setCsv(await file.text());
  };

  const run = async (dryRun) => {
    if (!csv) return toast.error('Choose a CSV file first');
    setBusy(true);
    try {
      const { data } = await api.post(cfg.url, { csv, dryRun });
      setResult(data);
      if (!dryRun) { toast.success(`${data.created} imported${data.failed ? `, ${data.failed} skipped` : ''}`); onDone?.(); }
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const imported = result && !result.dryRun;
  return (
    <Modal title={cfg.title} onClose={onClose}>
      <p className="text-sm text-slate-600">{cfg.columns}</p>
      <p className="mt-1 text-sm text-slate-500">{cfg.note}</p>
      <button type="button" className="mt-2 text-sm font-semibold text-brand-700 hover:underline" onClick={() => download(cfg.sample, cfg.example)}><Download size={14} className="mr-1 inline" />Download a sample file</button>
      <input type="file" accept=".csv,text/csv" onChange={pick} className="input mt-4" aria-label="CSV file" />
      {result && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-semibold">{result.dryRun ? `Check complete: ${result.created} of ${result.total} rows are ready to import` : `Done: ${result.created} imported`}{result.failed ? `, ${result.failed} problem row(s)` : ''}.</p>
          {result.errors.length > 0 && <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-red-700">{result.errors.map((e, i) => <li key={i}>Row {e.row}: {e.message}</li>)}</ul>}
          {imported && result.credentials?.length > 0 && (
            <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2">
              <p className="text-amber-900">Temporary passwords are shown only now. Download them and share them with the students.</p>
              <button className="btn-accent btn-sm mt-2" onClick={() => download('student-credentials.csv', ['Student ID,Email,Temporary password', ...result.credentials.map((c) => `${c.studentId},${c.email},${c.password}`)].join('\r\n'))}><Download size={14} />Download credentials</button>
            </div>
          )}
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-outline" onClick={onClose}>{imported ? 'Close' : 'Cancel'}</button>
        {!imported && <button className="btn-outline" onClick={() => run(true)} disabled={busy || !csv}>Check file</button>}
        {!imported && <button className="btn-primary" onClick={() => run(false)} disabled={busy || !csv || (result?.dryRun && !result.created)}><Upload size={16} />Import</button>}
      </div>
    </Modal>
  );
}
