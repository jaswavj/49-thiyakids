import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { billingApi } from '../../../api/billing/billing-api-service';
import '../BillingPage.css';
import '../master/Master.css';

type Line = {
  code?: string; name: string; categoryName?: string; hsn?: string; unitName?: string;
  qty: number; price: number; discount: number; total: number; gst: number;
  isExchanged?: number;
};
type Pay = { date: string; mode: string; method: string; paid: number; balance: number };
type Bill = {
  billDisplay: string; customerName?: string; customerPhone?: string; customerAddress?: string; customerGstin?: string;
  date: string; time: string; priceTotal: number; productDiscount: number; extraDiscount: number;
  exchangePointUsed?: number;
  loyaltyPointUsed?: number;
  loyaltyEarned?: number;
  payable: number; paid: number; balance: number; cashPaid?: number; bankPaid?: number;
  exchanged?: boolean; returned?: boolean;
  items: Line[]; payments: Pay[];
};

const money = (v?: number) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = (v?: number) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
const nz = (v?: number) => Number(v || 0) > 0.001;

const lineStatus = (v?: number) => (v === 1 ? 'Exchanged' : v === 2 ? 'Returned' : 'Sale');
const billStatus = (bill: Bill) => {
  if (bill.exchanged && bill.returned) return 'Exchanged / Returned';
  if (bill.exchanged) return 'Exchanged';
  if (bill.returned) return 'Returned';
  return '';
};

type Props = { billNo: string; onClose: () => void };

const Meta: React.FC<{ label: string; value?: string | null; wide?: boolean }> = ({ label, value, wide }) => {
  const text = (value || '').trim();
  if (!text || text === '-') return null;
  return (
    <div className={`bdm-meta-item${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      <strong>{text}</strong>
    </div>
  );
};

const SumRow: React.FC<{ label: string; value?: number; tone?: 'pay' | 'due' | 'ok' | 'mute' }> = ({ label, value, tone }) => (
  <div className={`bdm-sum-row${tone ? ` ${tone}` : ''}`}>
    <span>{label}</span>
    <strong>₹ {money(value)}</strong>
  </div>
);

const BillDetailModal: React.FC<Props> = ({ billNo, onClose }) => {
  const [bill, setBill] = useState<Bill | null>(null);

  useEffect(() => {
    let live = true;
    billingApi.printBill(billNo).then((res: any) => {
      if (!live) return;
      if (res?.success && res.data) setBill(res.data);
      else {
        toast.error('Bill not found');
        onClose();
      }
    }).catch(() => {
      if (!live) return;
      toast.error('Could not load bill details');
      onClose();
    });
    return () => { live = false; };
  }, [billNo]);

  const status = bill ? billStatus(bill) : '';
  const due = Number(bill?.balance || 0) > 0.001;
  const items = bill?.items || [];
  const showGst = items.some((line) => nz(line.gst));
  const showDisc = items.some((line) => nz(line.discount));

  return (
    <div className="pos-modal-back" onClick={onClose}>
      <div className="pos-modal bdm" onClick={(e) => e.stopPropagation()}>
        <div className="bdm-head">
          <div>
            <div className="bdm-kicker">Bill details</div>
            <h4 className="bdm-no">{bill?.billDisplay || billNo}</h4>
            <div className="bdm-sub">
              {bill ? `${bill.date || ''} ${bill.time || ''}`.trim() : 'Loading…'}
            </div>
          </div>
          <div className="bdm-head-acts">
            {status ? <span className="bdm-chip warn">{status}</span> : null}
            {bill && due ? <span className="bdm-chip due">Due ₹ {money(bill.balance)}</span> : null}
            {bill && !due ? <span className="bdm-chip ok">Paid</span> : null}
            <button className="mst-btn mst-btn-outline" type="button" onClick={onClose}>Close</button>
          </div>
        </div>

        {!bill ? (
          <div className="bdm-body"><div className="mst-empty">Loading bill…</div></div>
        ) : (
          <div className="bdm-body">
            <div className="bdm-meta">
              <Meta label="Customer" value={bill.customerName || 'Walk-in'} />
              <Meta label="Phone" value={bill.customerPhone} />
              <Meta label="GSTIN" value={bill.customerGstin} />
              <Meta label="Address" value={bill.customerAddress} wide />
            </div>

            <div className="bdm-items">
              <div className="bdm-sec-h">Items · {items.length}</div>
              <div className="mst-table-wrap bdm-table-wrap">
                <table className="mst-table bdm-table">
                  <thead>
                    <tr>
                      <th className="bdm-col-i">#</th>
                      <th>Product</th>
                      <th className="num">Qty</th>
                      <th className="num">Price</th>
                      {showDisc && <th className="num">Disc</th>}
                      {showGst && <th className="num">GST%</th>}
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 && <tr><td colSpan={7} className="mst-empty">No line items.</td></tr>}
                    {items.map((line, i) => (
                      <tr key={`${line.name}-${i}`}>
                        <td className="bdm-col-i">{i + 1}</td>
                        <td>
                          <div className="bdm-prod">{line.name}</div>
                          <div className="bdm-prod-meta">
                            {[line.code, line.hsn ? `HSN ${line.hsn}` : '', line.unitName, lineStatus(line.isExchanged) !== 'Sale' ? lineStatus(line.isExchanged) : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </td>
                        <td className="num">{qty(line.qty)}</td>
                        <td className="num">{money(line.price)}</td>
                        {showDisc && <td className="num">{money(line.discount)}</td>}
                        {showGst && <td className="num">{money(line.gst)}</td>}
                        <td className="num bdm-line-total">{money(line.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <aside className="bdm-sum">
              <div className="bdm-sec-h">Summary</div>
              <SumRow label="Item total" value={bill.priceTotal} />
              {nz(bill.productDiscount) && <SumRow label="Product disc" value={bill.productDiscount} tone="mute" />}
              {nz(bill.extraDiscount) && <SumRow label="Bill disc" value={bill.extraDiscount} tone="mute" />}
              {nz(bill.exchangePointUsed) && <SumRow label="Exchange" value={bill.exchangePointUsed} tone="mute" />}
              {nz(bill.loyaltyPointUsed) && <SumRow label="Loyalty used" value={bill.loyaltyPointUsed} tone="mute" />}
              {nz(bill.loyaltyEarned) && (
                <div className="bdm-sum-row mute">
                  <span>Loyalty earned</span>
                  <strong>+ ₹ {money(bill.loyaltyEarned)}</strong>
                </div>
              )}
              <SumRow label="Payable" value={bill.payable} tone="pay" />
              <SumRow label="Paid" value={bill.paid} tone="ok" />
              {nz(bill.cashPaid) && <SumRow label="Cash" value={bill.cashPaid} />}
              {nz(bill.bankPaid) && <SumRow label="Bank" value={bill.bankPaid} />}
              <SumRow label="Balance" value={bill.balance} tone={due ? 'due' : 'ok'} />
            </aside>

            {(bill.payments || []).length > 0 && (
              <div className="bdm-pays">
                <div className="bdm-sec-h">Payments</div>
                <div className="mst-table-wrap">
                  <table className="mst-table bdm-table">
                    <thead>
                      <tr>
                        <th>Date</th><th>Mode</th><th>Method</th>
                        <th className="num">Paid</th><th className="num">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bill.payments.map((p, i) => (
                        <tr key={`${p.date}-${i}`}>
                          <td>{p.date}</td>
                          <td>{p.mode}</td>
                          <td>{p.method}</td>
                          <td className="num">{money(p.paid)}</td>
                          <td className="num">{money(p.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const useBillDetail = () => {
  const [billNo, setBillNo] = useState<string | null>(null);
  return {
    openBill: (no?: string | null) => {
      const value = (no || '').trim();
      if (value) setBillNo(value);
    },
    billModal: billNo ? <BillDetailModal billNo={billNo} onClose={() => setBillNo(null)} /> : null,
  };
};

export default BillDetailModal;
