import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { expenseApi, expenseError, expensePage } from '../../../api/expense/expense-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import '../BillingPage.css';
import '../master/Master.css';

type Row = { id: number; name: string };

const ExpenseTypePage: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState(0);
  const [blockIt, setBlockIt] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async (p = page) => {
    try {
      const pg = expensePage<Row>(await expenseApi.types(p, DEFAULT_PAGE_SIZE));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(expenseError(err, 'Could not load expense types'));
    }
  };

  useEffect(() => {
    setPage(0);
  }, [search]);

  useEffect(() => {
    refresh(page);
  }, [page, search]);

  const openAdd = () => {
    setName('');
    setEditId(0);
    setBlockIt(false);
    setOpen(true);
  };

  const openEdit = (row: Row) => {
    setEditId(row.id);
    setName(row.name);
    setBlockIt(false);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setName('');
    setEditId(0);
    setBlockIt(false);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Expense type name is required');
      return;
    }
    setBusy(true);
    try {
      if (editId && blockIt) {
        await expenseApi.blockType(editId);
        toast.info('Expense type blocked successfully');
      } else {
        await expenseApi.saveType({ id: editId || undefined, name: name.trim() });
        toast.success(editId ? 'Expense type updated successfully!' : 'Expense type added successfully!');
      }
      close();
      await refresh();
    } catch (err) {
      toast.error(expenseError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-tags" /> Expense Types
          </h2>
          <div className="mst-note">{total} type{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search expense type..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Expense Type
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
                <th style={{ width: 72 }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={3} className="mst-empty">
                    <div className="prd-empty">
                      No expense types found.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Expense Type
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {filtered.map((row, i) => (
                <tr key={row.id} className="mst-click-row" onClick={() => openEdit(row)}>
                  <td>{page * DEFAULT_PAGE_SIZE + i + 1}</td>
                  <td><strong>{row.name}</strong></td>
                  <td>
                    <button className="mst-icon-btn" type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(row); }}>
                      <i className="fas fa-pen" />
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
              <h4>{editId ? 'Edit Expense Type' : 'Add Expense Type'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form one-col" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Expense Type Name <span className="req">*</span></label>
                <input className="mst-inp" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Enter expense type name" />
              </div>
              {editId > 0 && (
                <label className="mst-block mst-check">
                  <input type="checkbox" checked={blockIt} onChange={(e) => setBlockIt(e.target.checked)} />
                  Block this expense type
                </label>
              )}
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {editId ? 'Update' : 'Add Expense Type'}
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

export default ExpenseTypePage;
