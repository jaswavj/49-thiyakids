import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterError, masterPage } from '../../../api/master/master-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import { useShopFlags } from '../../hooks/useShopFlags';
import '../BillingPage.css';
import './Master.css';

type Customer = {
  id: number;
  name: string;
  address: string;
  phone: string;
  gstin: string;
  isGst: number;
  isEligibleForCommission: number;
};

const empty = {
  id: 0,
  name: '',
  phone: '',
  address: '',
  gstin: '',
  isGst: 0,
  isEligibleForCommission: 0,
  blockIt: false,
};

const dash = (v: string) => (v === '-' ? '' : v || '');

const CustomersPage: React.FC = () => {
  const { isTax, isEnableCommission } = useShopFlags();
  const [rows, setRows] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = async (p = page) => {
    try {
      const pg = masterPage<Customer>(await masterApi.customers(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(masterError(err, 'Could not load customers'));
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

  const openEdit = (row: Customer) => {
    setForm({
      id: row.id,
      name: row.name,
      phone: dash(row.phone),
      address: dash(row.address),
      gstin: dash(row.gstin),
      isGst: row.isGst,
      isEligibleForCommission: row.isEligibleForCommission,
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
      toast.warning('Customer name is required');
      return;
    }
    if (isTax && form.isGst && form.gstin.trim().length !== 15) {
      toast.warning('GSTIN must be exactly 15 characters');
      return;
    }
    setBusy(true);
    try {
      if (form.id && form.blockIt) {
        await masterApi.blockCustomer(form.id);
        toast.info('Customer blocked successfully');
      } else {
        await masterApi.saveCustomer({
          id: form.id || undefined,
          name: form.name.trim(),
          phone: form.phone,
          address: form.address,
          gstin: isTax && form.isGst ? form.gstin : form.gstin,
          isGst: isTax ? form.isGst : form.isGst,
          isEligibleForCommission: isEnableCommission ? form.isEligibleForCommission : form.isEligibleForCommission,
        });
        toast.success(form.id ? 'Customer updated successfully' : 'Customer added successfully');
      }
      close();
      await refresh();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-users" /> Customers
          </h2>
          <div className="mst-note">{total} customer{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Customer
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
                {isTax && <th style={{ width: 170 }}>GSTIN</th>}
                <th>Address</th>
                <th style={{ width: 72 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={isTax ? 6 : 5} className="mst-empty">
                    <div className="prd-empty">
                      No customers yet.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                          <i className="fas fa-plus" /> Add Customer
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
                  {isTax && <td>{row.gstin && row.gstin !== '-' ? row.gstin : '—'}</td>}
                  <td>{row.address && row.address !== '-' ? row.address : '—'}</td>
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
              <h4>{form.id ? 'Edit Customer' : 'Add Customer'}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Customer Name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </div>
              <div className="mst-fg">
                <label>Phone Number</label>
                <input className="mst-inp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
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
              <div className="mst-fg span-2">
                <label>Address</label>
                <textarea className="mst-area" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              {isEnableCommission && (
              <label className="mst-check span-2">
                <input
                  type="checkbox"
                  checked={form.isEligibleForCommission === 1}
                  onChange={(e) => setForm({ ...form, isEligibleForCommission: e.target.checked ? 1 : 0 })}
                />
                Eligible for commission
              </label>
              )}
              {form.id > 0 && (
                <label className="mst-block mst-check span-2">
                  <input type="checkbox" checked={form.blockIt} onChange={(e) => setForm({ ...form, blockIt: e.target.checked })} />
                  Block this customer
                </label>
              )}
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {form.id ? 'Update' : 'Add Customer'}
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

export default CustomersPage;
