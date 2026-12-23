import { useCallback, useEffect, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post } from '../lib/api';

function RowActions({ editTitle, onEdit, onDelete }) {
  return (
    <td><div className="flex gap-2 justify-end">
      <button className="admin-icon-btn" data-action="edit" title={editTitle} onClick={onEdit}><Icon name="edit" className="w-4 h-4" /></button>
      <button className="admin-icon-btn admin-icon-btn--danger" data-action="delete" title="Delete" onClick={onDelete}><Icon name="trash" className="w-4 h-4" /></button>
    </div></td>
  );
}

function CategoriesInner() {
  const flash = useFlash();
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const load = useCallback(() => get('/api/admin/categories').then((r) => setRows((r.data && r.data.categories) || [])).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const add = (e) => {
    e.preventDefault();
    post('/api/admin/categories', { action: 'create', name }).then(() => { setName(''); flash('success', 'Category added.'); load(); }).catch((err) => flash('error', err.message));
  };
  const remove = (id) => {
    if (!window.confirm('Delete this category?')) return;
    post('/api/admin/categories', { action: 'delete', id }).then(() => { flash('success', 'Category removed.'); load(); }).catch((err) => flash('error', err.message));
  };
  const rename = (c) => {
    const next = window.prompt('Rename category', c.name);
    if (!next || next === c.name) return;
    post('/api/admin/categories', { action: 'update', id: c.id, name: next }).then(() => { flash('success', 'Category updated.'); load(); }).catch((err) => flash('error', err.message));
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <span className="admin-panel-title">All Categories</span>
        <form id="add-form" className="flex gap-2" onSubmit={add}>
          <input type="text" id="add-name" className="admin-input" placeholder="New category name" required value={name} onChange={(e) => setName(e.target.value)} />
          <button className="admin-btn admin-btn-primary" type="submit"><Icon name="plus" className="w-4 h-4" /> Add</button>
        </form>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Name</th><th>Slug</th><th></th></tr></thead>
          <tbody id="table-body">
            {rows.length ? rows.map((c) => (
              <tr key={c.id} data-id={c.id}>
                <td className="admin-cell-title" data-field="name">{c.name}</td>
                <td className="text-gray-500">{c.slug}</td>
                <RowActions editTitle="Rename" onEdit={() => rename(c)} onDelete={() => remove(c.id)} />
              </tr>
            )) : <tr><td colSpan={3} className="admin-table-empty">No categories yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CountriesInner() {
  const flash = useFlash();
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const load = useCallback(() => get('/api/admin/countries').then((r) => setRows((r.data && r.data.countries) || [])).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const add = (e) => {
    e.preventDefault();
    post('/api/admin/countries', { action: 'create', name, code }).then(() => { setName(''); setCode(''); flash('success', 'Country added.'); load(); }).catch((err) => flash('error', err.message));
  };
  const remove = (id) => {
    if (!window.confirm('Delete this country?')) return;
    post('/api/admin/countries', { action: 'delete', id }).then(() => { flash('success', 'Country removed.'); load(); }).catch((err) => flash('error', err.message));
  };
  const edit = (c) => {
    const n = window.prompt('Country name', c.name);
    if (!n) return;
    const cd = window.prompt('Country code', c.code || '') || '';
    post('/api/admin/countries', { action: 'update', id: c.id, name: n, code: cd }).then(() => { flash('success', 'Country updated.'); load(); }).catch((err) => flash('error', err.message));
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <span className="admin-panel-title">All Countries</span>
        <form id="add-form" className="flex gap-2 flex-wrap" onSubmit={add}>
          <input type="text" id="add-name" className="admin-input" placeholder="Country name" required value={name} onChange={(e) => setName(e.target.value)} />
          <input type="text" id="add-code" className="admin-input" placeholder="Code (e.g. US)" style={{ maxWidth: '100px' }} value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="admin-btn admin-btn-primary" type="submit"><Icon name="plus" className="w-4 h-4" /> Add</button>
        </form>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Name</th><th>Code</th><th></th></tr></thead>
          <tbody id="table-body">
            {rows.length ? rows.map((c) => (
              <tr key={c.id} data-id={c.id}>
                <td className="admin-cell-title" data-field="name">{c.name}</td>
                <td className="text-gray-500" data-field="code">{c.code || ''}</td>
                <RowActions editTitle="Edit" onEdit={() => edit(c)} onDelete={() => remove(c.id)} />
              </tr>
            )) : <tr><td colSpan={3} className="admin-table-empty">No countries yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const Categories = () => <AdminLayout active="categories" title="Categories" subtitle="Genre labels used across the catalog"><CategoriesInner /></AdminLayout>;
export const Countries = () => <AdminLayout active="countries" title="Countries" subtitle="Origin-country labels used across the catalog"><CountriesInner /></AdminLayout>;
