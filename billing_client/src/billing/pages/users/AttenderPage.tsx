import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { usersApi, usersData, usersError } from '../../../api/users/users-api-service';
import '../BillingPage.css';
import '../master/Master.css';

type Attender = { id: number; name: string; code: string; isActive: number };

const empty = { id: 0, name: '', code: '' };

const AttenderPage: React.FC = () => {
  const [rows, setRows] = useState<Attender[]>([]);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async () => {
    try {
      setRows(usersData<Attender[]>(await usersApi.attenders()) || []);
    } catch (err) {
      toast.error(usersError(err, 'Could not load attenders'));
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const openAdd = () => {
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (row: Attender) => {
    setForm({ id: row.id, name: row.name, code: row.code || '' });
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setForm(empty);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning('Name is required');
      return;
    }
    setBusy(true);
    try {
      await usersApi.saveAttender({
        id: form.id || undefined,
        name: form.name.trim(),
        code: form.code.trim(),
      });
      toast.success(form.id ? 'Attender updated' : 'Attender added');
      close();
      await refresh();
    } catch (err) {
      toast.error(usersError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const toggleBlock = async (row: Attender) => {
    const next = row.isActive === 1 ? 'block' : 'unblock';
    if (!window.confirm(next === 'block' ? 'Block this attender?' : 'Unblock this attender?')) return;
    try {
      if (next === 'block') await usersApi.blockAttender(row.id);
      else await usersApi.unblockAttender(row.id);
      toast.success(next === 'block' ? 'Attender blocked' : 'Attender unblocked');
      await refresh();
    } catch (err) {
      toast.error(usersError(err, 'Update failed'));
    }
  };

  const filtered = rows.filter((r) =>
    [r.name, r.code].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-user-tie" /> Attender Management
          </h2>
          <div className="mst-note">{filtered.length} attender{filtered.length === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search attenders..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Attender
          </button>
        </div>
      </div>

      <div className="mst-card">
        <div className="mst-table-wrap prd-table-wrap">
          <table className="mst-table">
            <thead>
              <tr>
                <th style={{ width: 52 }}>#</th>
                <th>Name</th>
                <th style={{ width: 140 }}>Code</th>
                <th style={{ width: 110 }}>Status</th>
                <th style={{ width: 92 }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="mst-empty">
                    <div className="prd-empty">
                      No attenders found.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Attender
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {filtered.map((row, i) => (
                <tr key={row.id} className="mst-click-row" onClick={() => openEdit(row)}>
                  <td>{i + 1}</td>
                  <td><strong>{row.name}</strong></td>
                  <td>{row.code || '—'}</td>
                  <td>
                    <span className={`mst-badge ${row.isActive === 1 ? 'on' : 'off'}`}>
                      {row.isActive === 1 ? 'Active' : 'Blocked'}
                    </span>
                  </td>
                  <td>
                    <button className="mst-icon-btn" type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(row); }}>
                      <i className="fas fa-pen" />
                    </button>
                    <button
                      className={`mst-icon-btn ${row.isActive === 1 ? 'danger' : ''}`}
                      type="button"
                      title={row.isActive === 1 ? 'Block' : 'Unblock'}
                      onClick={(e) => { e.stopPropagation(); toggleBlock(row); }}
                    >
                      <i className={`fas ${row.isActive === 1 ? 'fa-ban' : 'fa-check'}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="pos-modal-back" onClick={() => { if (!busy) close(); }}>
          <div className="pos-modal prd-named" onClick={(e) => e.stopPropagation()}>
            <div className="pos-modal-head">
              <h4>{form.id ? 'Edit Attender' : 'Add Attender'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form one-col" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </div>
              <div className="mst-fg">
                <label>Code</label>
                <input className="mst-inp" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              </div>
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" type="submit" disabled={busy}>
                  {form.id ? 'Update' : 'Add Attender'}
                </button>
                <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttenderPage;
