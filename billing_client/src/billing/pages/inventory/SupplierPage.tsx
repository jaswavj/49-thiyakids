import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { inventoryApi, invError, invPage } from '../../../api/inventory/inventory-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import { useShopFlags } from '../../hooks/useShopFlags';
import '../BillingPage.css';
import '../master/Master.css';

type Supplier = {
  id: number;
  name: string;
  description: string;
  phone: string;
  gstin: string;
  isGst: number;
};

const empty = { id: 0, name: '', phone: '', description: '', gstin: '', isGst: 0, blockIt: false };

const dash = (v: string) => (v === '-' ? '' : v || '');

const SupplierPage: React.FC = () => {
  const { isTax } = useShopFlags();
  const [rows, setRows] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async (p = page) => {
    try {
      const pg = invPage<Supplier>(await inventoryApi.suppliers(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(invError(err, 'Could not load suppliers'));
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

  const openEdit = (row: Supplier) => {
    setForm({
      id: row.id,
      name: row.name,
      phone: dash(row.phone),
      description: dash(row.description),
      gstin: dash(row.gstin),
      isGst: row.isGst,
      blockIt: false,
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
      toast.warning('Supplier name is required');
      return;
    }
    if (isTax && form.isGst && form.gstin.trim().length !== 15) {
      toast.warning('GSTIN must be exactly 15 characters');
      return;
    }
    setBusy(true);
    try {
      if (form.id && form.blockIt) {
        await inventoryApi.blockSupplier(form.id);
        toast.info('Supplier blocked');
      } else {
        await inventoryApi.saveSupplier({
          id: form.id || undefined,
          name: form.name.trim(),
          phone: form.phone,
          description: form.description,
          gstin: form.isGst ? form.gstin : '',
          isGst: form.isGst,
        });
        toast.success(form.id ? 'Supplier updated' : 'Supplier added successfully');
      }
      close();
      await refresh();
    } catch (err) {
      toast.error(invError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-truck" /> Suppliers
          </h2>
          <div className="mst-note">{total} supplier{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search suppliers..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Supplier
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
                <th style={{ width: 140 }}>Phone</th>
                {isTax && <th style={{ width: 140 }}>GST Status</th>}
                {isTax && <th style={{ width: 170 }}>GSTIN</th>}
                <th>Address</th>
                <th style={{ width: 72 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={isTax ? 7 : 5} className="mst-empty">
                    <div className="prd-empty">
                      No suppliers yet.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Supplier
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
                  <td>{row.phone && row.phone !== '-' ? row.phone : '—'}</td>
                  {isTax && (
                  <td>
                    <span className={`mst-badge ${row.isGst === 1 ? 'on' : 'off'}`}>
                      {row.isGst === 1 ? 'Registered' : 'Not Registered'}
                    </span>
                  </td>
                  )}
                  {isTax && <td>{row.gstin && row.gstin !== '-' ? row.gstin : '—'}</td>}
                  <td>{row.description && row.description !== '-' ? row.description : '—'}</td>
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
          <div className="pos-modal prd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pos-modal-head">
              <h4>{form.id ? 'Edit Supplier' : 'Add Supplier'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Supplier Name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </div>
              <div className="mst-fg">
                <label>Phone Number</label>
                <input className="mst-inp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="mst-fg span-2">
                <label>Address</label>
                <textarea className="mst-area" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              {isTax && (
              <label className="mst-check">
                <input
                  type="checkbox"
                  checked={form.isGst === 1}
                  onChange={(e) => setForm({ ...form, isGst: e.target.checked ? 1 : 0, gstin: e.target.checked ? form.gstin : '' })}
                />
                GST Registered
              </label>
              )}
              {isTax && (
              <div className="mst-fg">
                <label>GSTIN {form.isGst === 1 && <span className="req">*</span>}</label>
                <input
                  className="mst-inp"
                  maxLength={15}
                  disabled={form.isGst !== 1}
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                />
              </div>
              )}
              {form.id > 0 && (
                <label className="mst-block mst-check span-2">
                  <input type="checkbox" checked={form.blockIt} onChange={(e) => setForm({ ...form, blockIt: e.target.checked })} />
                  Block this supplier
                </label>
              )}
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {form.id ? 'Update' : 'Add Supplier'}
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

export default SupplierPage;
