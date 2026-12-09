import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { inventoryApi, invData, invError } from '../../../api/inventory/inventory-api-service';
import '../BillingPage.css';
import '../master/Master.css';

export type PurchaseHeader = {
  id: number;
  title: string;
  supplierName?: string;
  invoiceDate?: string;
  total?: number | null;
  paid?: number | null;
  balance?: number | null;
  userName?: string;
  entryDate?: string;
  entryTime?: string;
};

type Line = {
  id: number;
  productName: string;
  quantity: number;
  free: number;
  rate: number;
  mrp: number;
  tax: number;
  netAmt: number;
};

const money = (v?: number | null) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = (v?: number) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
const nz = (v?: number | null) => Number(v || 0) > 0.001;

type Props = { header: PurchaseHeader; onClose: () => void };

const PurchaseDetailModal: React.FC<Props> = ({ header, onClose }) => {
  const [lines, setLines] = useState<Line[] | null>(null);

  useEffect(() => {
    let live = true;
    inventoryApi.purchaseDetails(header.id).then((res) => {
      if (!live) return;
      setLines(invData<Line[]>(res) || []);
    }).catch((err) => {
      if (!live) return;
      toast.error(invError(err, 'Could not load details'));
      onClose();
    });
    return () => { live = false; };
  }, [header.id]);

  const due = nz(header.balance);
  const showFree = (lines || []).some((d) => nz(d.free));
  const showTax = (lines || []).some((d) => nz(d.tax));

  return (
    <div className="pos-modal-back" onClick={onClose}>
      <div className="pos-modal bdm" onClick={(e) => e.stopPropagation()}>
        <div className="bdm-head">
          <div>
            <div className="bdm-kicker">Purchase details</div>
            <h4 className="bdm-no">{header.title}</h4>
            <div className="bdm-sub">
              {[header.entryDate, header.entryTime, header.userName].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="bdm-head-acts">
            {due
              ? <span className="bdm-chip due">Due ₹ {money(header.balance)}</span>
              : <span className="bdm-chip ok">Paid</span>}
            <button className="mst-btn mst-btn-outline" type="button" onClick={onClose}>Close</button>
          </div>
        </div>
        {!lines ? (
          <div className="bdm-body"><div className="mst-empty">Loading purchase…</div></div>
        ) : (
          <div className="bdm-body">
            <div className="bdm-meta">
              <div className="bdm-meta-item">
                <span>Supplier</span>
                <strong>{header.supplierName || '-'}</strong>
              </div>
              {header.invoiceDate ? (
                <div className="bdm-meta-item">
                  <span>Invoice date</span>
                  <strong>{header.invoiceDate}</strong>
                </div>
              ) : null}
              {header.userName ? (
                <div className="bdm-meta-item">
                  <span>Entered by</span>
                  <strong>{header.userName}</strong>
                </div>
              ) : null}
            </div>
            <div className="bdm-items">
              <div className="bdm-sec-h">Items · {lines.length}</div>
              <div className="mst-table-wrap bdm-table-wrap">
                <table className="mst-table bdm-table">
                  <thead>
                    <tr>
                      <th className="bdm-col-i">#</th>
                      <th>Product</th>
                      <th className="num">Qty</th>
                      {showFree && <th className="num">Free</th>}
                      <th className="num">Rate</th>
                      <th className="num">MRP</th>
                      {showTax && <th className="num">Tax%</th>}
                      <th className="num">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 && <tr><td colSpan={8} className="mst-empty">No line items.</td></tr>}
                    {lines.map((d, i) => (
                      <tr key={d.id}>
                        <td className="bdm-col-i">{i + 1}</td>
                        <td><div className="bdm-prod">{d.productName}</div></td>
                        <td className="num">{qty(d.quantity)}</td>
                        {showFree && <td className="num">{qty(d.free)}</td>}
                        <td className="num">{money(d.rate)}</td>
                        <td className="num">{money(d.mrp)}</td>
                        {showTax && <td className="num">{money(d.tax)}</td>}
                        <td className="num bdm-line-total">{money(d.netAmt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <aside className="bdm-sum">
              <div className="bdm-sec-h">Summary</div>
              <div className="bdm-sum-row">
                <span>Total</span>
                <strong>₹ {money(header.total)}</strong>
              </div>
              <div className="bdm-sum-row ok">
                <span>Paid</span>
                <strong>₹ {money(header.paid)}</strong>
              </div>
              <div className={`bdm-sum-row ${due ? 'due' : 'ok'}`}>
                <span>Balance</span>
                <strong>₹ {money(header.balance)}</strong>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};

export default PurchaseDetailModal;
