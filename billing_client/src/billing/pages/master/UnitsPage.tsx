import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterError, masterPage } from '../../../api/master/master-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import '../BillingPage.css';
import './Master.css';

type Unit = {
  id: number;
  name: string;
  convertionUnit: string;
  convertionCalculation: number | null;
  isActive: number;
};

const empty = { id: 0, name: '', convertionUnit: '', convertionCalculation: '' };

const UnitsPage: React.FC = () => {
  const [rows, setRows] = useState<Unit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async (p = page) => {
    try {
      const pg = masterPage<Unit>(await masterApi.units(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(masterError(err, 'Could not load units'));
    }
  };

  useEffect(() => {
    setPage(0);
  }, [search]);

  useEffect(() => {
    refresh(page);
  }, [page, search]);

  const openAdd = () => {
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (row: Unit) => {
    setForm({
      id: row.id,
      name: row.name,
      convertionUnit: row.convertionUnit || '',
      convertionCalculation: row.convertionCalculation == null ? '' : String(row.convertionCalculation),
    });
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setForm(empty);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning('Unit name is required');
      return;
    }
    setBusy(true);
    try {
      await masterApi.saveUnit({
        id: form.id || undefined,
        name: form.name.trim(),
        convertionUnit: form.convertionUnit,
        convertionCalculation: form.convertionCalculation === '' ? null : Number(form.convertionCalculation),
      });
      toast.success(form.id ? 'Unit updated' : 'Unit added');
      close();
      await refresh();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (row: Unit) => {
    try {
      await masterApi.unitStatus(row.id, row.isActive === 1 ? 0 : 1);
      toast.info(row.isActive === 1 ? 'Unit blocked' : 'Unit unblocked');
      await refresh();
    } catch (err) {
      toast.error(masterError(err, 'Status update failed'));
    }
  };

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-balance-scale" /> Units
          </h2>
          <div className="mst-note">{total} unit{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search units..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Unit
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
                <th>Conversion Unit</th>
                <th className="num">Conversion</th>
                <th style={{ width: 110 }}>Status</th>
                <th style={{ width: 92 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="mst-empty">
                    <div className="prd-empty">
                      No units yet.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Unit
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((row, i) => (
                <tr key={row.id} className="mst-click-row" onClick={() => openEdit(row)}>
                  <td>{page * DEFAULT_PAGE_SIZE + i + 1}</td>
                  <td><strong>{row.name}</strong></td>
                  <td>{row.convertionUnit || '—'}</td>
                  <td className="num">{row.convertionCalculation ?? '—'}</td>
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
                      className="mst-icon-btn danger"
                      type="button"
                      title={row.isActive === 1 ? 'Block' : 'Unblock'}
                      onClick={(e) => { e.stopPropagation(); toggle(row); }}
                    >
                      <i className={`fas ${row.isActive === 1 ? 'fa-ban' : 'fa-check'}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPagination page={page} size={DEFAULT_PAGE_SIZE} total={total} onChange={setPage} />
      </div>

      {open && (
        <div className="pos-modal-back" onClick={() => { if (!busy) close(); }}>
          <div className="pos-modal prd-named" onClick={(e) => e.stopPropagation()}>
            <div className="pos-modal-head">
              <h4>{form.id ? 'Edit Unit' : 'Add Unit'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form one-col" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Unit Name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </div>
              <div className="mst-fg">
                <label>Conversion Unit Name</label>
                <input className="mst-inp" value={form.convertionUnit} onChange={(e) => setForm({ ...form, convertionUnit: e.target.value })} />
              </div>
              <div className="mst-fg">
                <label>Conversion Calculation</label>
                <input
                  className="mst-inp"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.convertionCalculation}
                  onChange={(e) => setForm({ ...form, convertionCalculation: e.target.value })}
                />
                <span className="mst-note">How many conversion units per base unit.</span>
              </div>
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {form.id ? 'Update Unit' : 'Add Unit'}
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

export default UnitsPage;
