import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { accountApi, accountData, accountError } from '../../../api/account-reports/account-report-api-service';
import { adminApi, adminData } from '../../../api/admin/admin-api-service';
import { masterApi, masterData } from '../../../api/master/master-api-service';
import CollectionCards from '../../components/CollectionCards';
import ListPagination, { DEFAULT_PAGE_SIZE, normalizePage } from '../../components/ListPagination';
import '../master/Master.css';
import '../credit/Credit.css';
import { useShopFlags } from '../../hooks/useShopFlags';
import { useHeadings } from '../master/useHeadings';
import { n3, sum, today } from './reportHelpers';
import { useBillDetail } from './BillDetailModal';
import ReportActions from './ReportActions';

type Named = { id: number; name: string };
type Product = Named & { categoryId?: number; brandId?: number };
type Bill = {
  billNo: string; customer: string; total: number; payable: number; paid: number;
  cash: number; bank: number; balance: number; pendingBalance: number;
  exchPoint?: number; date: string; time: string; biller: string;
};
type Due = {
  customer: string; balance: number; cashPaid: number; bankPaid: number; mode: string;
  bankOption: string; date: string; time: string; biller: string;
};
type Summary = {
  saleTotal: number; saleCash: number; saleBank: number;
  dueTotal: number; dueCash: number; dueBank: number;
  totalCash: number; totalBank: number; grandTotal: number;
};

const emptySummary: Summary = {
  saleTotal: 0, saleCash: 0, saleBank: 0,
  dueTotal: 0, dueCash: 0, dueBank: 0,
  totalCash: 0, totalBank: 0, grandTotal: 0,
};

type SalesData = {
  bills: Bill[] | ReturnType<typeof normalizePage<Bill>>;
  dues: Due[] | ReturnType<typeof normalizePage<Due>>;
  summary?: Summary;
};

const SalesReportPage: React.FC = () => {
  const heads = useHeadings();
  const { isTax } = useShopFlags();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [mode, setMode] = useState('0');
  const [type, setType] = useState('0');
  const [userId, setUserId] = useState('0');
  const [taxBill, setTaxBill] = useState('0');
  const [categoryId, setCategoryId] = useState('0');
  const [brandId, setBrandId] = useState('0');
  const [productId, setProductId] = useState('0');
  const [users, setUsers] = useState<Named[]>([]);
  const [categories, setCategories] = useState<Named[]>([]);
  const [brands, setBrands] = useState<Named[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [dues, setDues] = useState<Due[]>([]);
  const [billTotal, setBillTotal] = useState(0);
  const [dueTotal, setDueTotal] = useState(0);
  const [billPage, setBillPage] = useState(0);
  const [duePage, setDuePage] = useState(0);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [moreOpen, setMoreOpen] = useState(false);
  const { openBill, billModal } = useBillDetail();

  const readSummary = (data: { summary?: Summary }) => setSummary({ ...emptySummary, ...(data.summary || {}) });

  useEffect(() => {
    adminApi.users().then((res) => setUsers(adminData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.categoriesAll().then((res) => setCategories(masterData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.brandsAll().then((res) => setBrands(masterData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.productOptions().then((res) => setProducts(masterData<Product[]>(res) || [])).catch(() => undefined);
  }, []);

  const filteredBrands = useMemo(() => {
    if (categoryId === '0') return brands;
    const ids = new Set(
      products.filter((p) => String(p.categoryId || 0) === categoryId).map((p) => Number(p.brandId || 0)),
    );
    const matched = brands.filter((b) => ids.has(b.id));
    return matched.length ? matched : brands;
  }, [brands, products, categoryId]);

  const filteredProducts = useMemo(() => products.filter((p) => {
    if (categoryId !== '0' && String(p.categoryId || 0) !== categoryId) return false;
    if (brandId !== '0' && String(p.brandId || 0) !== brandId) return false;
    return true;
  }), [products, categoryId, brandId]);

  const onCategory = (value: string) => {
    setCategoryId(value);
    setBrandId('0');
    setProductId('0');
  };

  const onBrand = (value: string) => {
    setBrandId(value);
    setProductId('0');
  };

  const fetchSales = async (billP: number, dueP: number, resetDues = false) => {
    const modeN = Number(mode);
    const typeN = Number(type);
    const userN = Number(userId);
    const taxN = isTax ? Number(taxBill) : 0;
    const catN = Number(categoryId);
    const brandN = Number(brandId);
    const prodN = Number(productId);
    try {
      if (resetDues) {
        const data = accountData<SalesData>(
          await accountApi.sales(from, to, modeN, typeN, userN, taxN, 0, DEFAULT_PAGE_SIZE, catN, brandN, prodN),
        );
        const billsPg = normalizePage(data.bills);
        const duesPg = normalizePage(data.dues);
        setBills(billsPg.items);
        setBillTotal(billsPg.total);
        setBillPage(0);
        setDues(duesPg.items);
        setDueTotal(duesPg.total);
        setDuePage(0);
        readSummary(data);
        return;
      }
      const [billRes, dueRes] = await Promise.all([
        accountApi.sales(from, to, modeN, typeN, userN, taxN, billP, DEFAULT_PAGE_SIZE, catN, brandN, prodN),
        accountApi.sales(from, to, modeN, typeN, userN, taxN, dueP, DEFAULT_PAGE_SIZE, catN, brandN, prodN),
      ]);
      const billData = accountData<SalesData>(billRes);
      const dueData = accountData<SalesData>(dueRes);
      const billsPg = normalizePage(billData.bills);
      const duesPg = normalizePage(dueData.dues);
      setBills(billsPg.items);
      setBillTotal(billsPg.total);
      setBillPage(billP);
      setDues(duesPg.items);
      setDueTotal(duesPg.total);
      setDuePage(dueP);
      readSummary(billData.summary ? billData : dueData);
    } catch (err) {
      toast.error(accountError(err, 'Could not load sales report'));
    }
  };

  const search = () => fetchSales(0, 0, true);
  const loadBills = (p: number) => fetchSales(p, duePage, false);
  const loadDues = (p: number) => fetchSales(billPage, p, false);

  const showCash = mode !== '2';
  const showBank = mode !== '1';
  const catName = categories.find((c) => String(c.id) === categoryId)?.name;
  const brandName = brands.find((b) => String(b.id) === brandId)?.name;
  const productName = products.find((p) => String(p.id) === productId)?.name;
  const userName = users.find((u) => String(u.id) === userId)?.name;
  const extraFilterCount = [
    mode !== '0',
    type !== '0',
    userId !== '0',
    isTax && taxBill !== '0',
    categoryId !== '0',
    brandId !== '0',
    productId !== '0',
  ].filter(Boolean).length;
  const chips = [
    `${from} — ${to}`,
    mode === '1' ? 'Cash' : mode === '2' ? 'Bank' : 'All modes',
    isTax && taxBill === '1' ? 'GST' : isTax && taxBill === '2' ? 'Non GST' : null,
    userName || null,
    catName || null,
    brandName || null,
    productName || null,
  ].filter(Boolean) as string[];

  const reportActions = (
    <ReportActions
      disabled={!bills}
      filename={`Sales_Report_${from}_${to}`}
      sheets={[
        {
          name: 'Sales',
          columns: [
            { key: 'billNo', label: 'Bill No' }, { key: 'customer', label: 'Customer' },
            { key: 'total', label: 'Total', num: true }, { key: 'exchPoint', label: 'Exch. Point', num: true },
            { key: 'payable', label: 'Payable', num: true },
            { key: 'paid', label: 'Paid', num: true }, { key: 'cash', label: 'Cash', num: true },
            { key: 'bank', label: 'Bank', num: true }, { key: 'balance', label: 'Balance', num: true },
            { key: 'pendingBalance', label: 'Pending', num: true }, { key: 'date', label: 'Date' },
            { key: 'time', label: 'Time' }, { key: 'biller', label: 'Biller' },
          ],
          rows: bills || [],
        },
        {
          name: 'Due Collection',
          columns: [
            { key: 'customer', label: 'Customer' }, { key: 'balance', label: 'Balance', num: true },
            { key: 'cashPaid', label: 'Cash Paid', num: true }, { key: 'bankPaid', label: 'Bank Paid', num: true },
            { key: 'mode', label: 'Mode' }, { key: 'bankOption', label: 'Bank Option' },
            { key: 'date', label: 'Date' }, { key: 'time', label: 'Time' }, { key: 'biller', label: 'Biller' },
          ],
          rows: dues,
        },
      ]}
    />
  );

  return (
    <div className="mst-page">
      <form
        className="mst-card rpt-filter no-print"
        style={{ marginBottom: 12 }}
        onSubmit={(e) => { e.preventDefault(); search(); }}
      >
        <div className="rpt-filter-top">
          <div>
            <h2 className="mst-title">
              <i className="fas fa-file-invoice" /> Sales Report
            </h2>
            <div className="mst-note">Choose dates, then generate. Open more filters if you need them.</div>
          </div>
        </div>
        <div className={`rpt-groups${moreOpen ? '' : ' rpt-groups-compact'}`}>
          <section className="rpt-group">
            <h3>Period</h3>
            <div className="rpt-range">
              <div className="mst-fg">
                <label>From</label>
                <input className="mst-inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <span className="rpt-range-sep" aria-hidden>—</span>
              <div className="mst-fg">
                <label>To</label>
                <input className="mst-inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
          </section>
          {moreOpen && (
          <section className="rpt-group">
            <h3>Bill</h3>
            <div className="rpt-fields rpt-fields-4">
              <div className="mst-fg">
                <label>Mode</label>
                <select className="mst-sel" value={mode} onChange={(e) => { setMode(e.target.value); if (e.target.value !== '2') setType('0'); }}>
                  <option value="0">All Mode</option>
                  <option value="1">Cash</option>
                  <option value="2">Bank</option>
                </select>
              </div>
              <div className="mst-fg">
                <label>Type</label>
                <select className="mst-sel" value={type} disabled={mode !== '2'} onChange={(e) => setType(e.target.value)}>
                  <option value="0">All Type</option>
                  <option value="1">UPI</option>
                  <option value="2">Debit Card</option>
                  <option value="3">Credit Card</option>
                  <option value="4">Net Banking</option>
                  <option value="5">Wallet</option>
                </select>
              </div>
              <div className="mst-fg">
                <label>User</label>
                <select className="mst-sel" value={userId} onChange={(e) => setUserId(e.target.value)}>
                  <option value="0">All Users</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              {isTax && (
              <div className="mst-fg">
                <label>GST</label>
                <select className="mst-sel" value={taxBill} onChange={(e) => setTaxBill(e.target.value)}>
                  <option value="0">All</option>
                  <option value="1">GST</option>
                  <option value="2">Non GST</option>
                </select>
              </div>
              )}
            </div>
          </section>
          )}
          {moreOpen && (
          <section className="rpt-group">
            <h3>{heads.head3}</h3>
            <div className="rpt-fields rpt-fields-3">
              <div className="mst-fg">
                <label>{heads.head1}</label>
                <select className="mst-sel" value={categoryId} onChange={(e) => onCategory(e.target.value)}>
                  <option value="0">All {heads.head1}s</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="mst-fg">
                <label>{heads.head2}</label>
                <select className="mst-sel" value={brandId} onChange={(e) => onBrand(e.target.value)}>
                  <option value="0">All {heads.head2}s</option>
                  {filteredBrands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="mst-fg">
                <label>{heads.head3}</label>
                <select className="mst-sel" value={productId} onChange={(e) => setProductId(e.target.value)}>
                  <option value="0">All {heads.head3}s</option>
                  {filteredProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
          </section>
          )}
        </div>
        <div className="rpt-filter-bar">
          <button className="mst-btn mst-btn-primary" type="submit">
            <i className="fas fa-search" /> Generate Report
          </button>
          <button
            className={`mst-btn mst-btn-outline${moreOpen ? ' rpt-more-on' : ''}`}
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
          >
            <i className={`fas ${moreOpen ? 'fa-chevron-up' : 'fa-sliders-h'}`} />
            {moreOpen ? 'Hide filters' : 'More filters'}
            {!moreOpen && extraFilterCount > 0 && <span className="rpt-more-count">{extraFilterCount}</span>}
          </button>
          {reportActions}
        </div>
      </form>
      {bills && (
        <>
          <div style={{ marginBottom: 12 }}>
            <CollectionCards data={summary} />
          </div>
          <div className="mst-card" style={{ marginBottom: 12 }}>
            <div className="mst-card-h">
              <span>Sales</span>
              <div className="rpt-chips">
                {chips.map((chip) => <span key={chip} className="rpt-chip">{chip}</span>)}
                <span className="rpt-count">{billTotal} bill{billTotal === 1 ? '' : 's'}</span>
              </div>
            </div>
            <div className="mst-table-wrap">
              <table className="mst-table mst-mobile-cards">
                <thead>
                  <tr>
                    <th>#</th><th>Bill No</th><th>Customer</th><th className="num">Total</th><th className="num rpt-hide-sm">Exch. Point</th><th className="num">Payable</th><th className="num">Paid</th>
                    {showCash && <th className="num">Cash</th>}
                    {showBank && <th className="num">Bank</th>}
                    <th className="num">Balance</th><th className="num rpt-hide-sm">Pending</th><th>Date</th><th className="rpt-hide-sm">Time</th><th>Biller</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.length === 0 && <tr><td colSpan={14} className="mst-empty">No sales found.</td></tr>}
                  {bills.map((row, i) => (
                    <tr key={`${row.billNo}-${i}`} className="mst-click-row" onClick={() => openBill(row.billNo)}>
                      <td data-role="index">{billPage * DEFAULT_PAGE_SIZE + i + 1}</td>
                      <td data-role="title" data-label="Bill No">{row.billNo}</td>
                      <td data-label="Customer">{row.customer}</td>
                      <td className="num" data-label="Total" data-sum>{n3(row.total)}</td>
                      <td className="num rpt-hide-sm" data-label="Exch. Point">{n3(row.exchPoint)}</td>
                      <td className="num" data-label="Payable" data-sum>{n3(row.payable)}</td>
                      <td className="num" data-label="Paid" data-sum>{n3(row.paid)}</td>
                      {showCash && <td className="num" data-label="Cash" data-sum>{n3(row.cash)}</td>}
                      {showBank && <td className="num" data-label="Bank" data-sum>{n3(row.bank)}</td>}
                      <td className="num" data-label="Balance" data-sum>{n3(row.balance)}</td>
                      <td className="num rpt-hide-sm" data-label="Pending">{n3(row.pendingBalance)}</td>
                      <td data-label="Date">{row.date}</td>
                      <td className="rpt-hide-sm" data-label="Time">{row.time}</td>
                      <td data-label="Biller">{row.biller}</td>
                    </tr>
                  ))}
                  {bills.length > 0 && (
                    <tr className="rpt-sum">
                      <td colSpan={3} data-sum data-label="Page total"><strong>Page total</strong></td>
                      <td className="num" data-sum data-label="Total"><strong>{n3(sum(bills, 'total'))}</strong></td>
                      <td className="num rpt-hide-sm" data-label="Exch. Point"><strong>{n3(sum(bills, 'exchPoint'))}</strong></td>
                      <td className="num" data-sum data-label="Payable"><strong>{n3(sum(bills, 'payable'))}</strong></td>
                      <td className="num" data-sum data-label="Paid"><strong>{n3(sum(bills, 'paid'))}</strong></td>
                      {showCash && <td className="num" data-sum data-label="Cash"><strong>{n3(sum(bills, 'cash'))}</strong></td>}
                      {showBank && <td className="num" data-sum data-label="Bank"><strong>{n3(sum(bills, 'bank'))}</strong></td>}
                      <td className="num" data-sum data-label="Balance"><strong>{n3(sum(bills, 'balance'))}</strong></td>
                      <td className="num rpt-hide-sm" data-label="Pending"><strong>{n3(sum(bills, 'pendingBalance'))}</strong></td>
                      <td colSpan={3} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPagination page={billPage} size={DEFAULT_PAGE_SIZE} total={billTotal} onChange={(p) => loadBills(p)} />
          </div>
          <div className="mst-card">
            <div className="mst-card-h">
              <span>Due Collection</span>
              <span className="rpt-count">{dueTotal} record{dueTotal === 1 ? '' : 's'}</span>
            </div>
            <div className="mst-table-wrap">
              <table className="mst-table mst-mobile-cards">
                <thead>
                  <tr>
                    <th>#</th><th>Customer</th><th className="num">Balance</th><th className="num">Cash Paid</th>
                    <th className="num">Bank Paid</th><th>Mode</th><th>Bank Option</th><th>Date</th><th className="rpt-hide-sm">Time</th><th>Biller</th>
                  </tr>
                </thead>
                <tbody>
                  {dues.length === 0 && <tr><td colSpan={10} className="mst-empty">No due collections.</td></tr>}
                  {dues.map((row, i) => (
                    <tr key={`${row.customer}-${i}`}>
                      <td data-role="index">{duePage * DEFAULT_PAGE_SIZE + i + 1}</td>
                      <td data-role="title" data-label="Customer">{row.customer}</td>
                      <td className="num" data-label="Balance" data-sum>{n3(row.balance)}</td>
                      <td className="num" data-label="Cash Paid" data-sum>{n3(row.cashPaid)}</td>
                      <td className="num" data-label="Bank Paid" data-sum>{n3(row.bankPaid)}</td>
                      <td data-label="Mode">{row.mode}</td>
                      <td data-label="Bank Option">{row.bankOption}</td>
                      <td data-label="Date">{row.date}</td>
                      <td className="rpt-hide-sm" data-label="Time">{row.time}</td>
                      <td data-label="Biller">{row.biller}</td>
                    </tr>
                  ))}
                  {dues.length > 0 && (
                    <tr className="rpt-sum">
                      <td colSpan={3} data-sum data-label="Page total"><strong>Page total</strong></td>
                      <td className="num" data-sum data-label="Cash Paid"><strong>{n3(sum(dues, 'cashPaid'))}</strong></td>
                      <td className="num" data-sum data-label="Bank Paid"><strong>{n3(sum(dues, 'bankPaid'))}</strong></td>
                      <td colSpan={5} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPagination page={duePage} size={DEFAULT_PAGE_SIZE} total={dueTotal} onChange={(p) => loadDues(p)} />
          </div>
        </>
      )}
      {billModal}
    </div>
  );
};

export default SalesReportPage;
