import { useState } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Modal, Field, Empty } from '../../components/ui';

// Used by both librarians and admins
export default function Categories() {
  const { data, loading, reload } = useApi('/categories');
  const [edit, setEdit] = useState(null); // null = closed, {} = new, {_id,...} = editing

  const save = async (e) => {
    e.preventDefault();
    if (!edit.name?.trim()) return toast.error('Category name is required');
    try {
      if (edit._id) await api.put(`/categories/${edit._id}`, edit); else await api.post('/categories', edit);
      toast.success(edit._id ? 'Category updated' : 'Category added'); setEdit(null); reload();
    } catch (err) { toast.error(errMsg(err)); }
  };
  const del = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try { await api.delete(`/categories/${c._id}`); toast.success('Category deleted'); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div>
      <PageHeader title="Book categories"><button className="btn-primary" onClick={() => setEdit({ name: '', description: '' })}><Plus size={16} />Add category</button></PageHeader>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.categories.length ? <Empty /> : (
          <table className="tbl"><thead><tr><th>Name</th><th>Description</th><th>Books</th><th></th></tr></thead>
            <tbody>{data.categories.map((c) => (
              <tr key={c._id}><td className="font-semibold">{c.name}</td><td className="text-slate-500">{c.description || '-'}</td><td>{c.bookCount}</td>
                <td><div className="flex gap-2"><button className="btn-outline btn-sm" onClick={() => setEdit(c)}><Pencil size={14} />Edit</button><button className="btn-danger btn-sm" onClick={() => del(c)}><Trash2 size={14} />Delete</button></div></td></tr>))}</tbody></table>)}
      </div>
      {edit && (
        <Modal title={edit._id ? 'Edit category' : 'Add category'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="Name"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></Field>
            <Field label="Description"><textarea className="input" rows={3} value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <button className="btn-primary w-full">Save category</button>
          </form>
        </Modal>)}
    </div>
  );
}
