import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterData, masterError, masterPage } from '../../../api/master/master-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import { useHeadings } from './useHeadings';
import '../BillingPage.css';
import './Master.css';

type Named = { id: number; name: string };
type Unit = { id: number; name: string; convertionUnit?: string; convertionCalculation?: number };
type Product = {
  id: number;
  name: string;
  code: string;
  categoryName: string;
  brandName: string;
  mrp: number;
  stock: number;
  cost: number;
  discType: number;
  discount: number;
  gst: number;
  unitId: number;
  hsn: string;
  unitName: string;
  commission: number;
  categoryId: number;
  brandId: number;
};

const emptyForm = {
  id: 0,
  categoryId: '',
  brandId: '',
  name: '',
  code: '',
  hsn: '',
  unitId: '',
  stock: '0',
  cost: '',
  mrp: '',
  commission: '0.00',
  discType: '0',
  discount: '0.00',
  gst: '0',
  blockIt: false,
};

const defaultBrandId = (brands: Named[]) => {
  const other = brands.find((b) => /other/i.test(b.name));
  return other ? String(other.id) : '';
};

const defaultUnitId = (units: Unit[]) => {
  const nos = units.find((u) => /^(nos|pcs)$/i.test(u.name));
  return nos ? String(nos.id) : '';
};

const blankForm = (lookups: { brands: Named[]; units: Unit[] }) => ({
  ...emptyForm,
  brandId: defaultBrandId(lookups.brands),
  unitId: defaultUnitId(lookups.units),
});

const money = (v: number) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const NAMED_PAGE_SIZE = 10;

const ProductPage: React.FC = () => {
  const heads = useHeadings();
  const [lookups, setLookups] = useState<{ categories: Named[]; brands: Named[]; units: Unit[]; nextProductCode?: string }>({
    categories: [],
    brands: [],
    units: [],
  });
  const [rows, setRows] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [namedKind, setNamedKind] = useState<null | 'category' | 'brand'>(null);
  const [namedName, setNamedName] = useState('');
  const [namedId, setNamedId] = useState(0);
  const [namedBlock, setNamedBlock] = useState(false);
  const [namedBusy, setNamedBusy] = useState(false);
  const [namedPick, setNamedPick] = useState(false);
  const [namedSearch, setNamedSearch] = useState('');
  const [namedPage, setNamedPage] = useState(0);
  const [namedRows, setNamedRows] = useState<Named[]>([]);
  const [namedTotal, setNamedTotal] = useState(0);
  const [taxEnabled, setTaxEnabled] = useState(true);
  const [commissionEnabled, setCommissionEnabled] = useState(true);
  const [nextCode, setNextCode] = useState('TKW001');

  const loadLookups = async () => {
    try {
      const lookup = masterData<any>(await masterApi.lookups());
      const generatedCode = lookup.nextProductCode || 'TKW001';
      const nextLookups = {
        categories: lookup.categories || [],
        brands: lookup.brands || [],
        units: lookup.units || [],
        nextProductCode: generatedCode,
      };
      setTaxEnabled(lookup.isTax !== 0);
      setCommissionEnabled(lookup.isEnableCommission !== 0);
      setNextCode(generatedCode);
      setLookups(nextLookups);
      setForm((prev) => {
        if (prev.id || productOpen) return prev;
        return {
          ...prev,
          brandId: prev.brandId || defaultBrandId(nextLookups.brands),
          unitId: prev.unitId || defaultUnitId(nextLookups.units),
        };
      });
      return nextLookups;
    } catch (err) {
      toast.error(masterError(err, 'Could not load lookups'));
      return { ...lookups, nextProductCode: nextCode };
    }
  };

  const refreshProducts = async (p = page) => {
    try {
      const pg = masterPage<Product>(await masterApi.products(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(masterError(err, 'Could not load products'));
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    setPage(0);
  }, [search]);

  useEffect(() => {
    refreshProducts(page);
  }, [page, search]);

  const selectedUnit = useMemo(
    () => lookups.units.find((u) => String(u.id) === form.unitId),
    [lookups.units, form.unitId]
  );

  const convFactor = useMemo(() => {
    if (!selectedUnit?.convertionUnit?.trim()) return 0;
    const n = Number(selectedUnit.convertionCalculation);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [selectedUnit]);

  const convUnitName = selectedUnit?.convertionUnit?.trim() || '';

  const unitConvFactor = (unitId: number) => {
    const unit = lookups.units.find((u) => u.id === unitId);
    if (!unit?.convertionUnit?.trim()) return 0;
    const f = Number(unit.convertionCalculation);
    return Number.isFinite(f) && f > 0 ? f : 0;
  };

  const storedToFormAmount = (stored: number, unitId: number) => {
    const f = unitConvFactor(unitId);
    if (!f) return stored;
    return Number((stored * f).toFixed(4));
  };

  const formAmountText = (n: number) => {
    if (!Number.isFinite(n)) return '';
    if (Number.isInteger(n)) return String(n);
    return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  };

  const convHint = (baseVal: string, skip = false) => {
    if (!convFactor || skip) return null;
    const n = Number(baseVal);
    if (!Number.isFinite(n)) return null;
    const per = n / convFactor;
    const text = Number.isInteger(per) ? String(per) : per.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    return <span className="mst-conv-hint">{text} / {convUnitName}</span>;
  };

  const openAddProduct = async () => {
    const latest = await loadLookups();
    setForm({
      ...blankForm(latest),
      code: latest.nextProductCode || nextCode || 'TKW001',
    });
    setOtherOpen(false);
    setProductOpen(true);
  };

  const openEdit = (row: Product) => {
    const uid = Number(row.unitId) || 0;
    setOtherOpen(true);
    setForm({
      id: row.id,
      categoryId: String(row.categoryId || ''),
      brandId: String(row.brandId || ''),
      name: row.name,
      code: row.code || '',
      hsn: row.hsn || '',
      unitId: String(row.unitId || ''),
      stock: String(row.stock ?? 0),
      cost: formAmountText(storedToFormAmount(Number(row.cost ?? 0), uid)),
      mrp: formAmountText(storedToFormAmount(Number(row.mrp ?? 0), uid)),
      commission: formAmountText(storedToFormAmount(Number(row.commission ?? 0), uid)),
      discType: String(row.discType ?? 0),
      discount: String(row.discount ?? 0),
      gst: String(row.gst ?? 0),
      blockIt: false,
    });
    setProductOpen(true);
  };

  const closeProduct = () => {
    setProductOpen(false);
    setForm(blankForm(lookups));
    setOtherOpen(false);
  };

  const resetNamedForm = () => {
    setNamedName('');
    setNamedId(0);
    setNamedBlock(false);
  };

  const openNamed = (kind: 'category' | 'brand', pick = false) => {
    setNamedKind(kind);
    setNamedName('');
    setNamedId(0);
    setNamedBlock(false);
    setNamedPick(pick);
    setNamedSearch('');
    setNamedPage(0);
    setNamedRows([]);
    setNamedTotal(0);
  };

  const closeNamed = () => {
    setNamedKind(null);
    setNamedName('');
    setNamedId(0);
    setNamedBlock(false);
    setNamedPick(false);
    setNamedSearch('');
    setNamedPage(0);
    setNamedRows([]);
    setNamedTotal(0);
  };

  const loadNamedList = async (kind: 'category' | 'brand', p = namedPage, q = namedSearch) => {
    const load = kind === 'category' ? masterApi.categories : masterApi.brands;
    const pg = masterPage<Named>(await load(p, NAMED_PAGE_SIZE, q.trim() || undefined));
    setNamedRows(pg.items);
    setNamedTotal(pg.total);
  };

  useEffect(() => {
    setNamedPage(0);
  }, [namedSearch, namedKind]);

  useEffect(() => {
    if (!namedKind) return;
    loadNamedList(namedKind, namedPage, namedSearch).catch((err) => {
      toast.error(masterError(err, 'Could not load list'));
    });
  }, [namedKind, namedPage, namedSearch]);

  const pickNamed = (kind: 'category' | 'brand', name: string, next: { categories: Named[]; brands: Named[] }) => {
    if (!namedPick) return;
    if (kind === 'category') {
      const found = next.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (found) setForm((prev) => ({ ...prev, categoryId: String(found.id) }));
    } else {
      const found = next.brands.find((b) => b.name.toLowerCase() === name.toLowerCase());
      if (found) setForm((prev) => ({ ...prev, brandId: String(found.id) }));
    }
  };

  const clearNamedFromForm = (kind: 'category' | 'brand', id: number) => {
    if (kind === 'category') {
      setForm((prev) => (String(prev.categoryId) === String(id) ? { ...prev, categoryId: '' } : prev));
    } else {
      setForm((prev) => (String(prev.brandId) === String(id) ? { ...prev, brandId: '' } : prev));
    }
  };

  const saveNamed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namedKind) return;
    const name = namedName.trim();
    if (!name) {
      toast.warning(`${namedKind === 'category' ? heads.head1 : heads.head2} name is required`);
      return;
    }
    setNamedBusy(true);
    try {
      const isCategory = namedKind === 'category';
      const label = isCategory ? heads.head1 : heads.head2;
      if (namedId && namedBlock) {
        if (isCategory) await masterApi.blockCategory(namedId);
        else await masterApi.blockBrand(namedId);
        toast.info(`${label} blocked`);
        clearNamedFromForm(namedKind, namedId);
      } else if (isCategory) {
        await masterApi.saveCategory({ id: namedId || undefined, name });
        toast.success(namedId ? `${label} updated` : `${label} added`);
      } else {
        await masterApi.saveBrand({ id: namedId || undefined, name });
        toast.success(namedId ? `${label} updated` : `${label} added`);
      }
      const next = await loadLookups();
      if (!namedBlock) pickNamed(namedKind, name, next);
      resetNamedForm();
      await loadNamedList(namedKind, namedPage, namedSearch);
      if (namedPick && !namedId && !namedBlock) closeNamed();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setNamedBusy(false);
    }
  };

  const blockNamed = async (row: Named) => {
    if (!namedKind) return;
    setNamedBusy(true);
    try {
      if (namedKind === 'category') await masterApi.blockCategory(row.id);
      else await masterApi.blockBrand(row.id);
      toast.info(`${namedKind === 'category' ? heads.head1 : heads.head2} blocked`);
      clearNamedFromForm(namedKind, row.id);
      if (namedId === row.id) resetNamedForm();
      await loadLookups();
      await loadNamedList(namedKind, namedPage, namedSearch);
    } catch (err) {
      toast.error(masterError(err, 'Block failed'));
    } finally {
      setNamedBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId || !form.brandId || !form.name.trim() || !form.unitId || form.cost === '' || form.mrp === '') {
      toast.warning('Please fill the required product fields');
      return;
    }
    setBusy(true);
    try {
      if (form.id && form.blockIt) {
        await masterApi.blockProduct(form.id);
        toast.info(`${heads.head3} blocked successfully`);
      } else {
        await masterApi.saveProduct({
          id: form.id || undefined,
          name: form.name.trim(),
          code: form.code,
          categoryId: Number(form.categoryId),
          brandId: Number(form.brandId),
          unitId: Number(form.unitId),
          hsn: form.hsn,
          stock: Number(form.stock || 0),
          cost: Number(form.cost),
          mrp: Number(form.mrp),
          commission: Number(form.commission || 0),
          discType: Number(form.discType),
          discount: Number(form.discount || 0),
          gst: Number(form.gst),
        });
        toast.success(form.id ? `${heads.head3} updated` : `${heads.head3} added`);
      }
      closeProduct();
      await loadLookups();
      await refreshProducts();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  const namedLabel = namedKind === 'category' ? heads.head1 : heads.head2;

  return (
    <div className="mst-page prd-page">
      <div className="prd-head no-print">
        <div>
          <h2 className="mst-title" style={{ margin: 0 }}>
            <i className="fas fa-cube" /> {heads.head3}
          </h2>
          <div className="mst-note">{total} item{total === 1 ? '' : 's'}</div>
        </div>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input className="mst-inp" placeholder={`Search ${heads.head3.toLowerCase()}s...`} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="mst-btn mst-btn-outline" type="button" onClick={() => openNamed('category')}>
            <i className="fas fa-layer-group" /> Add {heads.head1}
          </button>
          <button className="mst-btn mst-btn-outline" type="button" onClick={() => openNamed('brand')}>
            <i className="fas fa-tags" /> Add {heads.head2}
          </button>
          <button className="mst-btn mst-btn-primary" type="button" onClick={openAddProduct}>
            <i className="fas fa-plus" /> Add {heads.head3}
          </button>
        </div>
      </div>

      <div className="mst-card">
        <div className="mst-table-wrap prd-table-wrap">
          <table className="mst-table prd-table mst-mobile-cards">
            <colgroup>
              <col className="prd-col-idx" />
              <col className="prd-col-name" />
              <col className="prd-col-code" />
              <col className="prd-col-cat" />
              <col className="prd-col-brand" />
              <col className="prd-col-money" />
              <col className="prd-col-money" />
              {taxEnabled && <col className="prd-col-gst" />}
              <col className="prd-col-stock" />
              <col className="prd-col-act" />
            </colgroup>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Code</th>
                <th>{heads.head1}</th>
                <th>{heads.head2}</th>
                <th className="num">Cost</th>
                <th className="num">MRP</th>
                {taxEnabled && <th className="num">GST</th>}
                <th className="num">Stock</th>
                <th className="act" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={taxEnabled ? 10 : 9} className="mst-empty">
                    <div className="prd-empty">
                      No {heads.head3.toLowerCase()}s yet.
                      <div style={{ marginTop: 12 }}>
                        <button className="mst-btn mst-btn-primary" type="button" onClick={openAddProduct}>
                          <i className="fas fa-plus" /> Add {heads.head3}
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((row, i) => {
                const stock = Number(row.stock || 0);
                return (
                  <tr key={row.id} className="mst-click-row" onClick={() => openEdit(row)}>
                    <td data-role="index">{page * DEFAULT_PAGE_SIZE + i + 1}</td>
                    <td data-role="title"><strong>{row.name}</strong></td>
                    <td data-label="Code">{row.code || '—'}</td>
                    <td data-label={heads.head1}>{row.categoryName || '—'}</td>
                    <td data-label={heads.head2}>{row.brandName || '—'}</td>
                    <td className="num" data-label="Cost">{money(Number(row.cost || 0))}</td>
                    <td className="num" data-label="MRP">{money(Number(row.mrp || 0))}</td>
                    {taxEnabled && <td className="num" data-label="GST">{Number(row.gst || 0)}%</td>}
                    <td className="num" data-label="Stock">
                      <span className={`mst-badge ${stock > 0 ? 'on' : 'off'}`}>{stock.toFixed(3)}</span>
                    </td>
                    <td className="act">
                      <button className="mst-icon-btn" type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(row); }}>
                        <i className="fas fa-pen" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ListPagination page={page} size={DEFAULT_PAGE_SIZE} total={total} onChange={setPage} />
      </div>

      {productOpen && (
        <div className="pos-modal-back" onClick={() => { if (!busy) closeProduct(); }}>
          <div className="pos-modal prd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pos-modal-head">
              <h4>{form.id ? `Edit ${heads.head3}` : `Add ${heads.head3}`}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={closeProduct}>Close</button>
            </div>
            <form className="mst-form" onSubmit={onSubmit}>
              <div className="mst-fg">
                <label>{heads.head1} <span className="req">*</span></label>
                <div className="prd-select-row">
                  <select className="mst-sel" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                    <option value="">Select {heads.head1}</option>
                    {lookups.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <button className="mst-btn mst-btn-outline prd-plus" type="button" title={`Add ${heads.head1}`} onClick={() => openNamed('category', true)}>
                    <i className="fas fa-plus" />
                  </button>
                </div>
              </div>
              <div className="mst-fg">
                <label>{heads.head2} <span className="req">*</span></label>
                <div className="prd-select-row">
                  <select className="mst-sel" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                    <option value="">Select {heads.head2}</option>
                    {lookups.brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  <button className="mst-btn mst-btn-outline prd-plus" type="button" title={`Add ${heads.head2}`} onClick={() => openNamed('brand', true)}>
                    <i className="fas fa-plus" />
                  </button>
                </div>
              </div>
              <div className="mst-fg span-2">
                <label>{heads.head3} Name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </div>
              <div className="mst-fg">
                <label>{heads.head3} Code</label>
                <input
                  className="mst-inp"
                  value={form.code}
                  readOnly
                  title="Generated automatically"
                />
              </div>
              {taxEnabled && (
              <div className="mst-fg">
                <label>GST %</label>
                <select className="mst-sel" value={form.gst} onChange={(e) => setForm({ ...form, gst: e.target.value })}>
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
              )}
              <div className="mst-fg">
                <label>Cost Price <span className="req">*</span></label>
                <input className="mst-inp" type="number" step="0.001" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
                {convHint(form.cost)}
              </div>
              <div className="mst-fg">
                <label>MRP <span className="req">*</span></label>
                <input className="mst-inp" type="number" step="0.001" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
                {convHint(form.mrp)}
              </div>
              <div className="mst-other span-2">
                <button className="mst-other-btn" type="button" onClick={() => setOtherOpen((open) => !open)}>
                  <span>Other details</span>
                  <i className={`fas fa-chevron-${otherOpen ? 'up' : 'down'}`} />
                </button>
                {otherOpen && (
                  <div className="mst-other-body">
                    {taxEnabled && (
                    <div className="mst-fg">
                      <label>HSN Code</label>
                      <input className="mst-inp" value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} />
                    </div>
                    )}
                    <div className="mst-fg">
                      <label>Unit/Size <span className="req">*</span></label>
                      <select className="mst-sel" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })}>
                        <option value="">Select Unit/Size</option>
                        {lookups.units.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                      {convFactor > 0 && (
                        <span className="mst-note">Conversion: {convUnitName} ({convFactor} per {selectedUnit?.name})</span>
                      )}
                    </div>
                    {commissionEnabled && (
                    <div className="mst-fg">
                      <label>Commission (Rs)</label>
                      <input className="mst-inp" type="number" step="0.01" value={form.commission} onChange={(e) => setForm({ ...form, commission: e.target.value })} />
                      {convHint(form.commission)}
                    </div>
                    )}
                    <div className="mst-fg">
                      <label>Discount Type</label>
                      <select
                        className="mst-sel"
                        value={form.discType}
                        onChange={(e) => setForm({ ...form, discType: e.target.value, discount: e.target.value === '0' ? '0.00' : form.discount })}
                      >
                        <option value="0">Select Type</option>
                        <option value="1">Rs</option>
                        <option value="2">%</option>
                      </select>
                    </div>
                    <div className="mst-fg">
                      <label>Discount</label>
                      <input
                        className="mst-inp"
                        type="number"
                        step="0.01"
                        readOnly={form.discType === '0'}
                        value={form.discount}
                        onChange={(e) => setForm({ ...form, discount: e.target.value })}
                      />
                      {convHint(form.discount, form.discType !== '1')}
                    </div>
                  </div>
                )}
              </div>
              {form.id > 0 && (
                <label className="mst-block mst-check span-2">
                  <input type="checkbox" checked={form.blockIt} onChange={(e) => setForm({ ...form, blockIt: e.target.checked })} />
                  Block this {heads.head3.toLowerCase()}
                </label>
              )}
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                  {form.id ? 'Update' : `Add ${heads.head3}`}
                </button>
                <button className="mst-btn mst-btn-outline" type="button" disabled={busy} onClick={closeProduct}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {namedKind && (
        <div className="pos-modal-back prd-named-back" onClick={() => { if (!namedBusy) closeNamed(); }}>
          <div className="pos-modal prd-named" onClick={(e) => e.stopPropagation()}>
            <div className="pos-modal-head">
              <h4>{namedId ? `Edit ${namedLabel}` : namedLabel}</h4>
              <button className="mst-btn mst-btn-outline" type="button" disabled={namedBusy} onClick={closeNamed}>Close</button>
            </div>
            <form className="mst-form one-col prd-named-form" onSubmit={saveNamed}>
              <div className="mst-fg">
                <label>{namedLabel} Name <span className="req">*</span></label>
                <input className="mst-inp" value={namedName} onChange={(e) => setNamedName(e.target.value)} autoFocus placeholder={`Enter ${namedLabel.toLowerCase()} name`} />
              </div>
              {namedId > 0 && (
                <label className="mst-block mst-check">
                  <input type="checkbox" checked={namedBlock} onChange={(e) => setNamedBlock(e.target.checked)} />
                  Block this {namedLabel.toLowerCase()}
                </label>
              )}
              <div className="mst-actions">
                <button className="mst-btn mst-btn-primary" disabled={namedBusy} type="submit">
                  {namedId ? (namedBlock ? 'Block' : 'Update') : `Add ${namedLabel}`}
                </button>
                {namedId > 0 && (
                  <button className="mst-btn mst-btn-outline" type="button" disabled={namedBusy} onClick={resetNamedForm}>
                    New
                  </button>
                )}
              </div>
            </form>
            <div className="prd-named-list">
              <div className="prd-named-list-h">
                <span>{namedTotal} listed</span>
                <div className="mst-search prd-search">
                  <i className="fas fa-search" />
                  <input
                    className="mst-inp"
                    placeholder={`Search ${namedLabel.toLowerCase()}...`}
                    value={namedSearch}
                    onChange={(e) => setNamedSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="mst-table-wrap prd-named-table">
                <table className="mst-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>#</th>
                      <th>Name</th>
                      <th style={{ width: 92 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {namedRows.length === 0 && (
                      <tr>
                        <td colSpan={3} className="mst-empty">No {namedLabel.toLowerCase()} yet.</td>
                      </tr>
                    )}
                    {namedRows.map((row, i) => (
                      <tr
                        key={row.id}
                        className={`mst-click-row${namedId === row.id ? ' prd-named-active' : ''}`}
                        onClick={() => {
                          if (namedPick) {
                            setForm((prev) => namedKind === 'category'
                              ? { ...prev, categoryId: String(row.id) }
                              : { ...prev, brandId: String(row.id) });
                            closeNamed();
                            return;
                          }
                          setNamedId(row.id);
                          setNamedName(row.name);
                          setNamedBlock(false);
                        }}
                      >
                        <td>{namedPage * NAMED_PAGE_SIZE + i + 1}</td>
                        <td><strong>{row.name}</strong></td>
                        <td>
                          <button
                            className="mst-icon-btn"
                            type="button"
                            title="Edit"
                            onClick={(e) => { e.stopPropagation(); setNamedId(row.id); setNamedName(row.name); setNamedBlock(false); }}
                          >
                            <i className="fas fa-pen" />
                          </button>
                          <button
                            className="mst-icon-btn danger"
                            type="button"
                            title="Block"
                            disabled={namedBusy}
                            onClick={(e) => { e.stopPropagation(); blockNamed(row); }}
                          >
                            <i className="fas fa-ban" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ListPagination page={namedPage} size={NAMED_PAGE_SIZE} total={namedTotal} onChange={setNamedPage} disabled={namedBusy} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductPage;
