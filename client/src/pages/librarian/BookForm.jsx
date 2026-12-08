import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Field, Cover } from '../../components/ui';

const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const COVER_MAX = 1024 * 1024; // 1 MB (the server checks again)
const empty = { title: '', author: '', isbn: '', category: '', publisher: '', publicationYear: '', description: '', coverImage: '', totalCopies: 1, location: '' };

// Used for both "Add Book" and "Edit Book"
export default function BookForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: cats } = useApi('/categories');
  const [f, setF] = useState(empty);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [borrowed, setBorrowed] = useState(0);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!id) return;
    api.get(`/books/${id}`).then(({ data }) => {
      const b = data.book;
      setF({ ...empty, ...b, category: b.category?._id || '', publicationYear: b.publicationYear || '' });
      setBorrowed(b.totalCopies - b.availableCopies);
    }).catch((e) => { toast.error(errMsg(e)); nav('/librarian/books'); }).finally(() => setLoading(false));
  }, [id, nav]);

  // Upload the chosen image to the server; the returned address becomes the cover
  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // lets the same file be chosen again
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return toast.error('Choose a JPG, PNG or WebP image');
    if (file.size > COVER_MAX) return toast.error('The image is larger than 1 MB. Choose a smaller one');
    setUploading(true);
    try {
      const { data } = await api.post('/uploads/cover', file, { headers: { 'Content-Type': file.type } });
      setF((old) => ({ ...old, coverImage: data.url }));
      toast.success('Cover uploaded. Save the book to keep it');
    } catch (err) { toast.error(errMsg(err)); } finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.author.trim() || !f.isbn.trim()) return toast.error('Title, author and ISBN are required');
    if (!f.category) return toast.error('Choose a category');
    if (!(Number(f.totalCopies) >= 1)) return toast.error('Total copies must be at least 1');
    setBusy(true);
    const body = { ...f, totalCopies: Number(f.totalCopies), publicationYear: f.publicationYear ? Number(f.publicationYear) : undefined };
    try {
      if (id) await api.put(`/books/${id}`, body); else await api.post('/books', body);
      toast.success(id ? 'Book updated' : 'Book added'); nav('/librarian/books');
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  if (loading) return <Loader />;
  return (
    <div className="max-w-4xl">
      <PageHeader title={id ? 'Edit book' : 'Add a new book'} subtitle={id ? `${borrowed} copies are currently borrowed` : 'Fill in the catalogue details.'} />
      <form onSubmit={submit} className="grid gap-6 md:grid-cols-3">
        <div className="card grid gap-4 p-6 sm:grid-cols-2 md:col-span-2">
          <div className="sm:col-span-2"><Field label="Title *"><input className="input" value={f.title} onChange={set('title')} /></Field></div>
          <Field label="Author *"><input className="input" value={f.author} onChange={set('author')} /></Field>
          <Field label="ISBN *"><input className="input" value={f.isbn} onChange={set('isbn')} /></Field>
          <Field label="Category *"><select className="input" value={f.category} onChange={set('category')}><option value="">Select category</option>{cats?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
          <Field label="Publisher"><input className="input" value={f.publisher} onChange={set('publisher')} /></Field>
          <Field label="Publication year"><input type="number" className="input" value={f.publicationYear} onChange={set('publicationYear')} /></Field>
          <Field label={`Total copies * ${id ? `(min ${borrowed})` : ''}`}><input type="number" min={Math.max(1, borrowed)} className="input" value={f.totalCopies} onChange={set('totalCopies')} /></Field>
          <div className="sm:col-span-2"><Field label="Shelf / location"><input className="input" placeholder="e.g. SE-A1" value={f.location} onChange={set('location')} /></Field></div>
          <div className="sm:col-span-2">
            <p className="label">Book cover (optional)</p>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pickFile} aria-label="Upload cover image" />
              <button type="button" className="btn-outline" disabled={uploading} onClick={() => fileRef.current?.click()}><ImagePlus size={16} />{uploading ? 'Uploading...' : 'Upload image'}</button>
              {f.coverImage && <button type="button" className="btn-outline" onClick={() => setF({ ...f, coverImage: '' })}><Trash2 size={16} />Remove cover</button>}
              <span className="text-xs text-slate-500">JPG, PNG or WebP, up to 1 MB</span>
            </div>
            <div className="mt-3"><Field label="Or paste an image link"><input className="input" placeholder="https://..." value={f.coverImage} onChange={set('coverImage')} /></Field></div>
          </div>
          <div className="sm:col-span-2"><Field label="Description"><textarea rows={4} className="input" value={f.description} onChange={set('description')} /></Field></div>
          <div className="flex gap-3 sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : id ? 'Save changes' : 'Add book'}</button><button type="button" className="btn-outline" onClick={() => nav('/librarian/books')}>Cancel</button></div>
        </div>
        <div><p className="label">Cover preview</p><div className="w-40"><Cover book={{ title: f.title || 'Book title', coverImage: f.coverImage }} /></div></div>
      </form>
    </div>
  );
}
