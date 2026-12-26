import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BillingApiService } from '../../api/billing/billing-api-service';
import { A4Invoice } from './A4Invoice';
import './PrintBill.css';

const api = new BillingApiService();
const money = (n: number) => Number(n || 0).toFixed(2);
const hasVal = (v?: string) => !!v && v !== '-';

type Line = {
  name: string;
  categoryName?: string;
  hsn?: string;
  unitName?: string;
  qty: number;
  price: number;
  discount: number;
  total: number;
  gst: number;
};

const PrintBill: React.FC = () => {
  const { billNo } = useParams();
  const [params] = useSearchParams();
  const [bill, setBill] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!billNo) return;
    api.printBill(billNo).then((res: any) => {
      if (res?.success) {
        setBill(res.data);
      } else {
        setError('Bill not found');
      }
    }).catch(() => setError('Failed to load bill'));
  }, [billNo]);

  const format = params.get('format') === 'thermal' ? 1 : params.get('format') === 'a4' ? 2 : (bill?.printType || 2);
  const isA4 = format === 2;

  useEffect(() => {
    if (!bill || !isA4) return;
    const t = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(t);
  }, [bill, isA4]);

  const calc = useMemo(() => {
    const items: Line[] = bill?.items || [];
    let amount = 0;
    let discount = 0;
    let qty = 0;
    items.forEach((item) => {
      amount += Number(item.total || 0);
      discount += Number(item.discount || 0);
      qty += Number(item.qty || 0);
    });
    const extra = Number(bill?.extraDiscount || 0);
    const exchPoint = Number(bill?.exchangePointUsed || 0);
    const loyaltyUsed = Number(bill?.loyaltyPointUsed || 0);
    return {
      items, amount, discount, qty,
      subTotal: amount + discount,
      finalPaid: amount - extra - exchPoint - loyaltyUsed,
      extra,
      exchPoint,
      loyaltyUsed,
    };
  }, [bill]);

  if (error) return <div style={{ padding: 24 }}>{error}</div>;
  if (!bill) return <div style={{ padding: 24 }}>Loading bill…</div>;

  return (
    <div className="print-page">
      {isA4 && (
        <div className="print-controls no-print">
          <button className="go" type="button" onClick={() => window.print()}>Print</button>
          <button className="stop" type="button" onClick={() => window.close()}>Cancel</button>
        </div>
      )}

      {isA4 ? (
        <A4Invoice bill={bill} />
      ) : (
        <div className="th-wrap">
          <div className="th-center">
            <div className="th-name">{bill.companyName}</div>
            <div className="th-small">{bill.companyAddress}</div>
            {hasVal(bill.companyGstin) && <div className="th-small">GSTIN: {bill.companyGstin}</div>}
          </div>
          <div className="th-solid" />
          <div className="th-row th-bold">
            <span>Bill No: {bill.billDisplay}</span>
            <span>{bill.date}</span>
          </div>
          <div className="th-dash" />
          <div className="th-small">
            <div>Customer: {bill.customerName}</div>
            {hasVal(bill.customerPhone) && <div>Phone: {bill.customerPhone}</div>}
            {hasVal(bill.customerGstin) && <div>GSTIN: {bill.customerGstin}</div>}
          </div>
          <div className="th-dash" />
          <div className="th-row th-bold th-small">
            <span style={{ width: '50%' }}>ITEM</span>
            <span style={{ width: '15%', textAlign: 'center' }}>QTY</span>
            <span style={{ width: '17%', textAlign: 'right' }}>RATE</span>
            <span style={{ width: '18%', textAlign: 'right' }}>AMT</span>
          </div>
          <div className="th-dash" />
          {calc.items.map((item, i) => (
            <div className="th-item" key={i}>
              <div className="th-bold th-small">{item.name}</div>
              <div className="th-row th-small">
                <span style={{ width: '50%' }}>{item.gst > 0 ? `GST ${item.gst}%` : ''}</span>
                <span style={{ width: '15%', textAlign: 'center' }}>{item.qty}</span>
                <span style={{ width: '17%', textAlign: 'right' }}>{money(item.price)}</span>
                <span style={{ width: '18%', textAlign: 'right' }}>{money(item.total)}</span>
              </div>
              {Number(item.discount) > 0 && <div className="th-small" style={{ textAlign: 'right' }}>Disc: -{money(item.discount)}</div>}
            </div>
          ))}
          <div className="th-solid" />
          <div className="th-row"><span>Items:</span><span>{calc.qty}</span></div>
          <div className="th-dash" />
          <div className="th-row"><span>Sub Total:</span><span>₹ {money(calc.subTotal)}</span></div>
          {calc.discount > 0 && <div className="th-row"><span>Item Discount:</span><span>- ₹ {money(calc.discount)}</span></div>}
          {calc.extra > 0 && <div className="th-row"><span>Extra Discount:</span><span>- ₹ {money(calc.extra)}</span></div>}
          {calc.exchPoint > 0 && <div className="th-row"><span>Exchange Point:</span><span>- ₹ {money(calc.exchPoint)}</span></div>}
          {calc.loyaltyUsed > 0 && <div className="th-row"><span>Loyalty:</span><span>- ₹ {money(calc.loyaltyUsed)}</span></div>}
          {Number(bill?.loyaltyEarned || 0) > 0 && <div className="th-row"><span>Loyalty earned:</span><span>₹ {money(bill.loyaltyEarned)}</span></div>}
          <div className="th-row th-grand"><span>TOTAL:</span><span>₹ {money(calc.finalPaid)}</span></div>
          <div className="th-row"><span>Paid:</span><span>₹ {money(bill.paid)}</span></div>
          {Number(bill.balance) !== 0 && (
            <div className="th-row th-bold">
              <span>{bill.balance > 0 ? 'Balance Due:' : 'Change:'}</span>
              <span>₹ {money(Math.abs(bill.balance))}</span>
            </div>
          )}
          {(Number(bill.oldBalance) > 0 || Number(bill.finalBalance) > 0) && (
            <>
              <div className="th-row"><span>Old Balance:</span><span>₹ {money(bill.oldBalance)}</span></div>
              <div className="th-row th-grand"><span>Final Balance:</span><span>₹ {money(bill.finalBalance)}</span></div>
            </>
          )}
          <div className="th-center" style={{ marginTop: 10 }}>
            <div className="th-bold">{String(bill.amountInWords || '').toUpperCase()}</div>
            <div style={{ marginTop: 5 }}>Thank You! Visit Again</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrintBill;
