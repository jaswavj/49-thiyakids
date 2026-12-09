import { toast } from 'react-toastify';
import { adminApi, adminData } from '../../api/admin/admin-api-service';
import { billingApi } from '../../api/billing/billing-api-service';

type Card = {
  billDisplay: string;
  customerName?: string;
  customerPhone?: string;
  payable?: number;
  exchPoint?: number;
  date?: string;
  time?: string;
};

type Company = { shopName?: string; address?: string; gstin?: string };

const money = (v?: number) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const block = (...lines: Array<string | false | undefined | null>) =>
  lines.filter((line): line is string => Boolean(line && String(line).trim())).join('\n');

let companyCache: Company | null = null;

const loadCompany = async (): Promise<Company> => {
  if (companyCache) return companyCache;
  try {
    companyCache = adminData<Company>(await adminApi.company()) || {};
  } catch {
    companyCache = {};
  }
  return companyCache;
};

const downloadPng = (dataUrl: string, filename: string) => {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
};

const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
  const words = String(text || '').split(' ');
  const lines: string[] = [];
  let cur = '';
  words.forEach((word) => {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  });
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
};

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const cropPng = (src: HTMLCanvasElement, height: number, scale: number): string => {
  const H = Math.max(1, Math.ceil(height));
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = H * scale;
  const ctx = out.getContext('2d');
  if (!ctx) return src.toDataURL('image/png');
  ctx.drawImage(src, 0, 0, src.width, H * scale, 0, 0, src.width, H * scale);
  return out.toDataURL('image/png');
};

const drawBillPng = (bill: any, shop: string): string => {
  const items = (bill?.items || []) as Array<{ name?: string; qty?: number; price?: number; total?: number }>;
  const W = 440;
  const pad = 22;
  const inner = W - pad * 2;
  const oldBalance = Number(bill?.oldBalance || 0);
  const finalBalance = Number(bill?.finalBalance || 0);
  const showAccount = oldBalance !== 0 || finalBalance !== 0;
  const itemDisc = Number(bill?.productDiscount || 0);
  const extraDisc = Number(bill?.extraDiscount || 0);
  const exch = Number(bill?.exchangePointUsed || 0);
  const loyaltyUsed = Number(bill?.loyaltyPointUsed || 0);
  const thisDue = Number(bill?.balance || 0);
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = 2400 * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(scale, scale);
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, 2400);

  ctx.font = 'bold 20px Segoe UI, sans-serif';
  const shopLines = wrapText(ctx, shop, inner).slice(0, 2);
  const addr = String(bill?.companyAddress || '').replace(/\n/g, ', ');
  ctx.font = '11px Segoe UI, sans-serif';
  const addrLines = addr && addr !== '-' ? wrapText(ctx, addr, inner).slice(0, 2) : [];
  const gstin = String(bill?.companyGstin || '').trim();
  const headerH = 28 + shopLines.length * 24 + addrLines.length * 14 + (gstin && gstin !== '-' ? 14 : 0) + 18;

  ctx.fillStyle = '#0b2545';
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, headerH - 3, W, 3);

  let y = 16;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Segoe UI, sans-serif';
  shopLines.forEach((line) => {
    ctx.fillText(line, W / 2, y);
    y += 24;
  });
  ctx.font = '11px Segoe UI, sans-serif';
  ctx.fillStyle = '#c5d4e8';
  addrLines.forEach((line) => {
    ctx.fillText(line, W / 2, y);
    y += 14;
  });
  if (gstin && gstin !== '-') {
    ctx.fillText(`GSTIN ${gstin}`, W / 2, y);
    y += 14;
  }
  y = headerH + 16;

  roundRect(ctx, pad, y, inner, 62, 10);
  ctx.fillStyle = '#f4f7fb';
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.font = '10px Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BILL NO', pad + 12, y + 10);
  ctx.textAlign = 'right';
  ctx.fillText('DATE', W - pad - 12, y + 10);
  ctx.fillStyle = '#0b2545';
  ctx.font = 'bold 15px Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(bill?.billDisplay || ''), pad + 12, y + 28);
  ctx.textAlign = 'right';
  ctx.font = '12px Segoe UI, sans-serif';
  ctx.fillText(`${bill?.date || ''} ${bill?.time || ''}`.trim(), W - pad - 12, y + 30);
  y += 76;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0b2545';
  ctx.font = 'bold 13px Segoe UI, sans-serif';
  ctx.fillText(String(bill?.customerName || 'Customer'), pad + 2, y);
  y += 18;
  ctx.font = '12px Segoe UI, sans-serif';
  ctx.fillStyle = '#475569';
  if (bill?.customerPhone && bill.customerPhone !== '-') {
    ctx.fillText(String(bill.customerPhone), pad + 2, y);
    y += 16;
  }
  y += 8;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 10;
  ctx.font = 'bold 10px Segoe UI, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', pad + 2, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', W - pad - 2, y);
  ctx.fillText('QTY', W - pad - 92, y);
  y += 18;

  items.forEach((item, idx) => {
    ctx.font = '12px Segoe UI, sans-serif';
    const nameLines = wrapText(ctx, item.name || 'Item', inner - 120);
    const rowH = Math.max(28, nameLines.length * 16 + 10);
    if (idx % 2 === 0) {
      roundRect(ctx, pad, y - 4, inner, rowH, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    nameLines.forEach((line, i) => {
      ctx.fillText(line, pad + 8, y + i * 16);
    });
    ctx.textAlign = 'right';
    ctx.fillText(String(Number(item.qty || 0)), W - pad - 92, y);
    ctx.font = 'bold 12px Segoe UI, sans-serif';
    ctx.fillText(`₹${money(item.total)}`, W - pad - 8, y);
    y += rowH;
  });

  y += 6;
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 12;

  const moneyRow = (label: string, value: string, opts?: { muted?: boolean; bold?: boolean }) => {
    ctx.font = opts?.bold ? 'bold 13px Segoe UI, sans-serif' : '12px Segoe UI, sans-serif';
    ctx.fillStyle = opts?.muted ? '#64748b' : '#334155';
    ctx.textAlign = 'left';
    ctx.fillText(label, pad + 4, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, W - pad - 4, y);
    y += 20;
  };
  moneyRow('Total', `₹${money(bill?.priceTotal || bill?.payable)}`, { muted: true });
  if (itemDisc > 0) moneyRow('Item discount', `- ₹${money(itemDisc)}`, { muted: true });
  if (extraDisc > 0) moneyRow('Extra discount', `- ₹${money(extraDisc)}`, { muted: true });
  if (exch > 0) moneyRow('Exchange point', `- ₹${money(exch)}`, { muted: true });
  if (loyaltyUsed > 0) moneyRow('Loyalty', `- ₹${money(loyaltyUsed)}`, { muted: true });

  roundRect(ctx, pad, y, inner, 38, 8);
  ctx.fillStyle = '#0b2545';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Payable', pad + 14, y + 11);
  ctx.textAlign = 'right';
  ctx.fillText(`₹${money(bill?.payable)}`, W - pad - 14, y + 11);
  y += 50;

  moneyRow('Paid', `₹${money(bill?.paid)}`);
  if (thisDue !== 0) {
    moneyRow(thisDue > 0 ? 'This due' : 'Change', `₹${money(Math.abs(thisDue))}`, { bold: true });
  }

  if (showAccount) {
    y += 4;
    roundRect(ctx, pad, y, inner, 64, 10);
    ctx.fillStyle = '#fff7ed';
    ctx.fill();
    ctx.fillStyle = '#9a3412';
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Old balance', pad + 14, y + 12);
    ctx.textAlign = 'right';
    ctx.fillText(`₹${money(oldBalance)}`, W - pad - 14, y + 12);
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 14px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Final balance', pad + 14, y + 36);
    ctx.textAlign = 'right';
    ctx.fillText(`₹${money(finalBalance)}`, W - pad - 14, y + 36);
    y += 76;
  }

  y += 8;
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 14;
  ctx.textAlign = 'center';
  ctx.font = '12px Segoe UI, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Thank you. Visit again.', W / 2, y);
  y += 22;
  ctx.fillStyle = '#0b2545';
  ctx.fillRect(0, y, W, 6);
  y += 6;

  return cropPng(canvas, y, scale);
};

export async function openBillWhatsApp(card: Card) {
  const digits = (card.customerPhone || '').replace(/\D/g, '');
  const [company, printRes] = await Promise.all([
    loadCompany(),
    billingApi.printBill(card.billDisplay).catch(() => null),
  ]);
  const bill = printRes?.success ? printRes.data : null;
  const shop = String(bill?.companyName || company.shopName || '').trim() || 'Shop';
  const customer = String(bill?.customerName || card.customerName || 'Customer').trim();
  const when = `${bill?.date || card.date || ''} ${bill?.time || card.time || ''}`.trim();
  const items = (bill?.items || []) as Array<{ name?: string; qty?: number; total?: number }>;
  const itemLines = items.map((item, i) =>
    `${i + 1}. ${item.name || 'Item'}  x${Number(item.qty || 0)}  ₹${money(item.total)}`
  );

  const extra = Number(bill?.extraDiscount || 0);
  const itemDisc = Number(bill?.productDiscount || 0);
  const exch = Number(bill?.exchangePointUsed ?? card.exchPoint ?? 0);
  const loyaltyUsed = Number(bill?.loyaltyPointUsed || 0);
  const payable = Number(bill?.payable ?? card.payable ?? 0);
  const total = Number(bill?.priceTotal || 0);
  const paid = Number(bill?.paid || 0);
  const balance = Number(bill?.balance || 0);
  const oldBalance = Number(bill?.oldBalance || 0);
  const finalBalance = Number(bill?.finalBalance || 0);
  const phone = bill?.customerPhone || card.customerPhone || '';
  const phoneDigits = (phone || digits).replace(/\D/g, '');

  if (bill) {
    const png = drawBillPng(bill, shop);
    if (png) downloadPng(png, `Bill_${card.billDisplay}.png`);
  }

  const text = [
    `*${shop}*`,
    `Dear ${customer},`,
    'Thank you for shopping with us.',
    block(`*Sales Invoice #${card.billDisplay}*`, when && `Date: ${when}`),
    itemLines.length ? `*Items*\n${itemLines.join('\n')}` : '',
    block(
      total > 0 && `Total: ₹${money(total)}`,
      itemDisc > 0 && `Item Disc: ₹${money(itemDisc)}`,
      extra > 0 && `Extra Disc: ₹${money(extra)}`,
      exch > 0 && `Exchange Point: ₹${money(exch)}`,
      loyaltyUsed > 0 && `Loyalty: ₹${money(loyaltyUsed)}`,
      `*Payable: ₹${money(payable)}*`,
      paid > 0 && `Paid: ₹${money(paid)}`,
      balance > 0 && `This Due: ₹${money(balance)}`,
      (oldBalance !== 0 || finalBalance !== 0) && `Old Balance: ₹${money(oldBalance)}`,
      (oldBalance !== 0 || finalBalance !== 0) && `*Final Balance: ₹${money(finalBalance)}*`,
    ),
    'Bill image downloaded. Attach the PNG in WhatsApp.',
    'Thank you. Visit again.',
  ].filter(Boolean).join('\n\n');

  if (phoneDigits.length < 10) {
    toast.success('Bill PNG downloaded. Add customer phone to share on WhatsApp.');
    return;
  }
  const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
  window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, '_blank');
}
