import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { accountApi, accountData, accountError } from '../../../api/account-reports/account-report-api-service';
import { billingApi } from '../../../api/billing/billing-api-service';
import '../master/Master.css';
import { n2, sum, today } from './reportHelpers';
import { useBillDetail } from './BillDetailModal';
import ReportActions from './ReportActions';

type Hit = { id: number; name: string; phone?: string; loyaltyPoint?: number };
type Balance = { id: number; customer: string; phone: string; loyaltyPoint: number };
type Entry = {
  dateTime: string;
  customer: string;
  phone: string;
  billNo: string;
  oldPoint: number;
  earned: number;
  used: number;
  balance: number;
  notes: string;
};
type LoyaltyData = { entries: Entry[]; balances: Balance[] };

const LoyaltyReportPage: React.FC = () => {
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [customerId, setCustomerId] = useState('0');
  const [custText, setCustText] = useState('');
  const [custHits, setCustHits] = useState<Hit[]>([]);
  const [q, setQ] = useState('');
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [busy, setBusy] = useState(false);
  const custTimer = useRef<number | null>(null);
  const custWrap = useRef<HTMLDivElement | null>(null);
  const { openBill, billModal } = useBillDetail();

  const loadBalances = async () => {
    try {
      const data = accountData<LoyaltyData>(await accountApi.loyalty(today(), today(), 0));
      setBalances(data.balances || []);
    } catch (err) {
      toast.error(accountError(err, 'Could not load loyalty balances'));
    }
  };

  useEffect(() => {
    loadBalances();
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (custWrap.current && !custWrap.current.contains(e.target as Node)) setCustHits([]);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const shownBalances = useMemo(() => {
    const text = q.trim().toLowerCase();
    if (!text) return balances;
    return balances.filter((row) => row.customer.toLowerCase().includes(text) || (row.phone || '').includes(text));
  }, [balances, q]);

  const custLabel = (c: { name?: string; customer?: string; phone?: string }) => {
    const name = (c.name || c.customer || '').trim();
    const phone = (c.phone || '').trim();
    if (phone && phone !== '-') return `${name} · ${phone}`;
    return name;
  };

  const searchCustomers = (value: string) => {
    setCustText(value);
    setCustomerId('0');
    if (custTimer.current) window.clearTimeout(custTimer.current);
    const term = value.trim();
    if (!term) {
      setCustHits([]);
      return;
    }
    custTimer.current = window.setTimeout(async () => {
      try {
        const nameRes: any = await billingApi.searchCustomers(term);
        const phoneRes: any = /\d/.test(term) ? await billingApi.searchCustomers(undefined, term) : { data: [] };
        const seen = new Map<number, Hit>();
        for (const row of [...(nameRes?.data || []), ...(phoneRes?.data || [])] as Hit[]) {
          if (row?.id) seen.set(row.id, row);
        }
        setCustHits([...seen.values()]);
      } catch {
        setCustHits([]);
      }
    }, 250);
  };

  const pickCustomer = (c: Hit) => {
    setCustomerId(String(c.id));
    setCustText(custLabel(c));
    setCustHits([]);
  };

  const clearCustomer = () => {
    setCustomerId('0');
    setCustText('');
    setCustHits([]);
  };

  const viewLedger = async (cust = customerId) => {
    if (custText.trim() && Number(cust) <= 0) {
      toast.warning('Select a customer from the list, or clear the field for all customers');
      return;
    }
    setBusy(true);
    try {
      const data = accountData<LoyaltyData>(await accountApi.loyalty(from, to, Number(cust) || 0));
      setEntries(data.entries || []);
      setBalances(data.balances || []);
      setCustHits([]);
    } catch (err) {
      toast.error(accountError(err, 'Could not load loyalty ledger'));
    } finally {
      setBusy(false);
    }
  };

  const viewCustomerLedger = (row: Balance) => {
    setCustomerId(String(row.id));
    setCustText(custLabel(row));
    setCustHits([]);
    void viewLedger(String(row.id));
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title no-print"><i className="fas fa-gift" /> Loyalty Point Report</h2>

      <div className="mst-card" style={{ marginBottom: 12 }}>
        <div className="mst-card-h">
          <span>Current loyalty balances</span>
          <div className="prd-head-actions no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div className="mst-search prd-search">
              <i className="fas fa-search" />
              <input className="mst-inp" placeholder="Search customer..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <ReportActions
              disabled={shownBalances.length === 0}
              filename={`Loyalty_Balances_${today()}`}
              sheets={[{
                name: 'Balances',
                columns: [
                  { key: 'customer', label: 'Customer' },
                  { key: 'phone', label: 'Phone' },
                  { key: 'loyaltyPoint', label: 'Loyalty Point', num: true },
                ],
                rows: shownBalances,
              }]}
            />
          </div>
        </div>
        <div className="mst-table-wrap">
          <table className="mst-table mst-mobile-cards">
            <thead>
              <tr>
                <th>#</th><th>Customer</th><th>Phone</th><th className="num">Loyalty Point</th>
                <th className="act no-print" style={{ width: 92 }}></th>
              </tr>
            </thead>
            <tbody>
              {shownBalances.length === 0 && <tr><td colSpan={5} className="mst-empty">No customers with loyalty points.</td></tr>}
              {shownBalances.map((row, i) => (
                <tr key={row.id}>
                  <td data-role="index">{i + 1}</td>
                  <td data-role="title">{row.customer}</td>
                  <td data-label="Phone">{row.phone || '-'}</td>
                  <td className="num" data-label="Loyalty">{n2(row.loyaltyPoint)}</td>
                  <td className="act no-print">
                    <button
                      className="mst-btn mst-btn-outline"
                      type="button"
                      disabled={busy}
                      onClick={() => viewCustomerLedger(row)}
                    >
                      Ledger
                    </button>
                  </td>
                </tr>
              ))}
              {shownBalances.length > 0 && (
                <tr className="rpt-sum">
                  <td colSpan={3} data-role="title"><strong>Total</strong></td>
                  <td className="num" data-sum data-label="Loyalty"><strong>{n2(sum(shownBalances, 'loyaltyPoint'))}</strong></td>
                  <td className="no-print" />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mst-card">
        <div className="mst-card-h">Loyalty ledger</div>
        <form
          className="mst-card-b mst-form no-print"
          onSubmit={(e) => { e.preventDefault(); void viewLedger(); }}
        >
          <div className="mst-fg">
            <label>From Date</label>
            <input className="mst-inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>To Date</label>
            <input className="mst-inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="mst-fg rpt-ac" ref={custWrap}>
            <label>Customer</label>
            <div className="rpt-ac-row">
              <input
                className="mst-inp"
                value={custText}
                autoComplete="off"
                placeholder="Type name or phone"
                onChange={(e) => searchCustomers(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && custHits[0]) {
                    e.preventDefault();
                    pickCustomer(custHits[0]);
                  } else if (e.key === 'Escape') {
                    setCustHits([]);
                  }
                }}
              />
              {custText && (
                <button className="mst-icon-btn" type="button" title="All customers" onClick={clearCustomer}>
                  <i className="fas fa-times" />
                </button>
              )}
            </div>
            {custHits.length > 0 && (
              <div className="rpt-suggest" role="listbox">
                {custHits.map((c) => (
                  <button key={c.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickCustomer(c)}>
                    <span>{c.name}{c.phone && c.phone !== '-' ? ` · ${c.phone}` : ''}</span>
                    {Number(c.loyaltyPoint) > 0.001 && <em className="rpt-suggest-tag">Loyalty {n2(c.loyaltyPoint)}</em>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mst-actions">
            <button className="mst-btn mst-btn-primary" type="submit" disabled={busy}>
              {busy ? 'Loading…' : 'View Ledger'}
            </button>
            <ReportActions
              disabled={!entries}
              filename={`Loyalty_Ledger_${from}_${to}`}
              sheets={[{
                name: 'Ledger',
                columns: [
                  { key: 'dateTime', label: 'Date / Time' },
                  { key: 'customer', label: 'Customer' },
                  { key: 'phone', label: 'Phone' },
                  { key: 'billNo', label: 'Bill No' },
                  { key: 'oldPoint', label: 'Old', num: true },
                  { key: 'earned', label: 'Earned', num: true },
                  { key: 'used', label: 'Used', num: true },
                  { key: 'balance', label: 'Balance', num: true },
                  { key: 'notes', label: 'Notes' },
                ],
                rows: entries || [],
              }]}
            />
          </div>
        </form>

        {entries && (
          <div className="mst-table-wrap">
            <div className="mst-card-h" style={{ boxShadow: 'none' }}>
              {from} — {to}
              {customerId !== '0' ? ` · ${custText || 'Customer'}` : ''}
            </div>
            <table className="mst-table mst-mobile-cards">
              <thead>
                <tr>
                  <th>#</th><th>Date / Time</th><th>Customer</th><th>Phone</th><th>Bill No</th>
                  <th className="num">Old</th><th className="num">Earned</th><th className="num">Used</th>
                  <th className="num">Balance</th><th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 && <tr><td colSpan={10} className="mst-empty">No loyalty entries in this period.</td></tr>}
                {entries.map((row, i) => (
                  <tr
                    key={`${row.billNo}-${row.dateTime}-${i}`}
                    className={row.billNo ? 'mst-click-row' : undefined}
                    onClick={() => { if (row.billNo) openBill(row.billNo); }}
                  >
                    <td data-role="index">{i + 1}</td>
                    <td data-label="Date">{row.dateTime}</td>
                    <td data-role="title">{row.customer}</td>
                    <td data-label="Phone">{row.phone || '-'}</td>
                    <td data-label="Bill">{row.billNo || '-'}</td>
                    <td className="num" data-label="Old">{n2(row.oldPoint)}</td>
                    <td className="num" data-label="Earned">{n2(row.earned)}</td>
                    <td className="num" data-label="Used">{n2(row.used)}</td>
                    <td className="num" data-label="Balance">{n2(row.balance)}</td>
                    <td data-label="Notes">{row.notes || '-'}</td>
                  </tr>
                ))}
                {entries.length > 0 && (
                  <tr className="rpt-sum">
                    <td colSpan={6} data-role="title"><strong>Total</strong></td>
                    <td className="num" data-sum data-label="Earned"><strong>{n2(sum(entries, 'earned'))}</strong></td>
                    <td className="num" data-sum data-label="Used"><strong>{n2(sum(entries, 'used'))}</strong></td>
                    <td colSpan={2} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {billModal}
    </div>
  );
};

export default LoyaltyReportPage;
