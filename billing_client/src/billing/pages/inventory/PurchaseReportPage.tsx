import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { inventoryApi, invData, invError, invPage } from '../../../api/inventory/inventory-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import '../master/Master.css';
import '../BillingPage.css';
import ReportActions from '../account-reports/ReportActions';
import PurchaseDetailModal from './PurchaseDetailModal';

type Supplier = { id: number; name: string };
type Row = {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  total: number;
  paid: number;
  balance: number;
  entryDate: string;
  entryTime: string;
  userName: string;
  supplierName: string;
  prno: string;
};
const today = () => new Date().toISOString().slice(0, 10);
const money = (v?: number) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const PurchaseReportPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [supplierId, setSupplierId] = useState('0');
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [openRow, setOpenRow] = useState<Row | null>(null);

  useEffect(() => {
    inventoryApi.suppliersAll().then((res) => setSuppliers(invData<Supplier[]>(res) || [])).catch(() => undefined);
  }, []);

  const search = async (p = 0) => {
    try {
      const pg = invPage<Row>(await inventoryApi.purchaseReport(
        from, to, supplierId === '0' ? undefined : Number(supplierId), p, DEFAULT_PAGE_SIZE,
      ));
      setRows(pg.items);
      setTotal(pg.total);
      setPage(p);
      setOpenRow(null);
    } catch (err) {
      toast.error(invError(err, 'Could not load report'));
    }
  };

  const openDetails = (row: Row) => setOpenRow(row);

  return (
    <div className="mst-page">
      <h2 className="mst-title no-print">
        <i className="fas fa-chart-bar" /> Purchase Report
      </h2>
      <div className="mst-card no-print" style={{ marginBottom: 12 }}>
        <div className="mst-card-b mst-form">
          <div className="mst-fg">
            <label>From Date</label>
            <input className="mst-inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>To Date</label>
            <input className="mst-inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>Supplier</label>
            <select className="mst-sel" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="0">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="mst-actions">
            <button className="mst-btn mst-btn-primary" type="button" onClick={() => search(0)}>Generate Report</button>
            <ReportActions
              disabled={rows.length === 0}
              filename={`Purchase_Report_${from}_${to}`}
              sheets={[{
                name: 'Purchases',
                columns: [
                  { key: 'invoiceNo', label: 'Inv No' }, { key: 'invoiceDate', label: 'Invoice Date' },
                  { key: 'supplierName', label: 'Supplier' }, { key: 'total', label: 'Total', num: true },
                  { key: 'paid', label: 'Paid', num: true }, { key: 'balance', label: 'Balance', num: true },
                  { key: 'entryDate', label: 'Date' }, { key: 'entryTime', label: 'Time' }, { key: 'userName', label: 'User' },
                ],
                rows,
              }]}
            />
          </div>
        </div>
      </div>
      <div className="mst-card">
        <div className="mst-table-wrap">
          <table className="mst-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Inv No / GR No</th>
                <th>Invoice Date</th>
                <th>Supplier</th>
                <th className="num">Total</th>
                <th className="num">Paid</th>
                <th className="num">Balance</th>
                <th>Date</th>
                <th>Time</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={10} className="mst-empty">No purchase records found for the selected period.</td></tr>}
              {rows.map((row, i) => (
                <tr key={row.id} className="mst-click-row" onClick={() => openDetails(row)}>
                  <td>{page * DEFAULT_PAGE_SIZE + i + 1}</td>
                  <td>{row.invoiceNo}/{row.prno}</td>
                  <td>{row.invoiceDate}</td>
                  <td>{row.supplierName}</td>
                  <td className="num">{money(row.total)}</td>
                  <td className="num">{money(row.paid)}</td>
                  <td className="num">{money(row.balance)}</td>
                  <td>{row.entryDate}</td>
                  <td>{row.entryTime}</td>
                  <td>{row.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPagination page={page} size={DEFAULT_PAGE_SIZE} total={total} onChange={(p) => search(p)} />
      </div>
      {openRow && (
        <PurchaseDetailModal
          header={{
            id: openRow.id,
            title: `${openRow.invoiceNo}/${openRow.prno}`,
            supplierName: openRow.supplierName,
            invoiceDate: openRow.invoiceDate,
            total: openRow.total,
            paid: openRow.paid,
            balance: openRow.balance,
            userName: openRow.userName,
            entryDate: openRow.entryDate,
            entryTime: openRow.entryTime,
          }}
          onClose={() => setOpenRow(null)}
        />
      )}
    </div>
  );
};

export default PurchaseReportPage;
