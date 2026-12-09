import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterError, masterPage } from '../../../api/master/master-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import '../BillingPage.css';
import './Master.css';

type TableRow = { id: number; name: string; isOccupied: number };

const CafeTablesPage: React.FC = () => {
  const [rows, setRows] = useState<TableRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState(0);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async (p = page) => {
    try {
      const pg = masterPage<TableRow>(await masterApi.tables(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(masterError(err, 'Could not load tables'));
    }
  };

  useEffect(() => {
    setPage(0);
  }, [search]);

  useEffect(() => {
    refresh(page);
  }, [page, search]);

  const openAdd = () => {
    setEditId(0);
    setName('');
    setOpen(true);
  };

  const openEdit = (row: TableRow) => {
    setEditId(row.id);
    setName(row.name);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setEditId(0);
    setName('');
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Table name is required');
      return;
    }
    setBusy(true);
    try {
      await masterApi.saveTable({ id: editId || undefined, name: name.trim() });
      toast.success(editId ? 'Table updated' : 'Table added');
      close();
      await refresh();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm('Delete this table?')) return;
    try {
      await masterApi.deleteTable(id);
      toast.info('Table deleted');
      await refresh();
    } catch (err) {
      toast.error(masterError(err, 'Delete failed'));
    }
  };

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-chair" /> Cafe Tables
          </h2>
          <div className="mst-note">{total} table{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search tables..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Table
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
                <th style={{ width: 120 }}>Status</th>
                <th style={{ width: 92 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="mst-empty">
                    <div className="prd-empty">
                      No tables yet.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Table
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
                  <td>
                    <span className={`mst-badge ${row.isOccupied === 1 ? 'off' : 'on'}`}>
                      {row.isOccupied === 1 ? 'Occupied' : 'Free'}
                    </span>
                  </td>
                  <td>
                    <button className="mst-icon-btn" type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(row); }}>
                      <i className="fas fa-pen" />
                    </button>
                    <button className="mst-icon-btn danger" type="button" title="Delete" onClick={(e) => { e.stopPropagation(); remove(row.id); }}>
                      <i className="fas fa-trash" />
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
              <h4>{editId ? 'Edit Table' : 'Add Table'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form one-col" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Table Name <span className="req">*</span></label>
                <input className="mst-inp" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
              </div>
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {editId ? 'Update' : 'Add Table'}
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

export default CafeTablesPage;
