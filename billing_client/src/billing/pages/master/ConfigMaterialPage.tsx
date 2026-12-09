import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterData, masterError } from '../../../api/master/master-api-service';
import '../BillingPage.css';
import './Master.css';

type Option = { id: number; name: string; code: string };
type Component = { id: number; name: string; code: string; quantity: number; componentProductId: number };

const ConfigMaterialPage: React.FC = () => {
  const [products, setProducts] = useState<Option[]>([]);
  const [productId, setProductId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [qty, setQty] = useState('1');
  const [rows, setRows] = useState<Component[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    masterApi
      .lookups()
      .then((res) => setProducts(masterData<any>(res).products || []))
      .catch((err) => toast.error(masterError(err, 'Could not load products')));
  }, []);

  const loadComponents = async (id: string) => {
    if (!id) {
      setRows([]);
      return;
    }
    try {
      setRows(masterData<Component[]>(await masterApi.components(Number(id))) || []);
    } catch (err) {
      toast.error(masterError(err, 'Could not load components'));
    }
  };

  const pickProduct = (id: string) => {
    setProductId(id);
    loadComponents(id);
  };

  const openAdd = () => {
    if (!productId) {
      toast.warning('Select a main product first');
      return;
    }
    setComponentId('');
    setQty('1');
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setComponentId('');
    setQty('1');
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !componentId) {
      toast.warning('Select main product and component');
      return;
    }
    setBusy(true);
    try {
      await masterApi.saveComponent({
        productId: Number(productId),
        componentProductId: Number(componentId),
        quantity: Number(qty || 0),
      });
      toast.success('Component added');
      close();
      await loadComponents(productId);
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm('Remove this component?')) return;
    try {
      await masterApi.deleteComponent(id);
      toast.info('Component removed');
      await loadComponents(productId);
    } catch (err) {
      toast.error(masterError(err, 'Delete failed'));
    }
  };

  const selected = products.find((p) => String(p.id) === productId);

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-cogs" /> Config Product Material
          </h2>
          <div className="mst-note">
            {productId ? `${rows.length} component${rows.length === 1 ? '' : 's'}` : 'Select a main product'}
          </div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-fg" style={{ minWidth: 240 }}>
            <select className="mst-sel" value={productId} onChange={(e) => pickProduct(e.target.value)}>
              <option value="">Select Main Product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
              ))}
            </select>
          </div>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
            <i className="fas fa-plus" /> Add Component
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
                <th className="num" style={{ width: 110 }}>Qty</th>
                <th style={{ width: 72 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="mst-empty">
                    <div className="prd-empty">
                      {productId
                        ? `No components for ${selected?.name || 'this product'}.`
                        : 'Select a main product to view components.'}
                      {productId && (
                        <div style={{ marginTop: 12 }}>
                          <button className="mst-btn mst-btn-primary" type="button" onClick={openAdd}>
                            <i className="fas fa-plus" /> Add Component
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((row, i) => (
                <tr key={row.id}>
                  <td>{i + 1}</td>
                  <td><strong>{row.name}</strong></td>
                  <td>{row.code || '—'}</td>
                  <td className="num">{row.quantity}</td>
                  <td>
                    <button className="mst-icon-btn danger" type="button" title="Remove" onClick={() => remove(row.id)}>
                      <i className="fas fa-trash" />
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
              <h4>Add Component</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Close</button>
            </div>
            <form className="mst-form one-col" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>Main Product</label>
                <input className="mst-inp" value={selected ? `${selected.name} (${selected.code})` : ''} readOnly />
              </div>
              <div className="mst-fg">
                <label>Component Product <span className="req">*</span></label>
                <select className="mst-sel" value={componentId} onChange={(e) => setComponentId(e.target.value)} autoFocus>
                  <option value="">Select Component</option>
                  {products.filter((p) => String(p.id) !== productId).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>
              <div className="mst-fg">
                <label>Quantity</label>
                <input className="mst-inp" type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">Add Component</button>
                <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={close}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ConfigMaterialPage;
