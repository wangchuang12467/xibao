// Parse pasted order text in memory. Return only report fields.
(function (root) {
  'use strict';
  const clean = value => String(value ?? '').normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/gu, '');
  const order = /^(?:交易)?订单(?:编号|号码?|[Ii1l][Dd0]|编码|流水号)/;
  const received = /(?:订单实收(?:金额)?|实收金额|(?:订单|用户|客户|买家|顾客)?实付(?:金额)?|成交金额|核销金额|实付款|实际支付(?:金额)?|支付金额|实收)[:：]?/;
  const blocked = /(?:核销已退|核销已撤销|已撤销核销|已退款|退款成功|退款中|部分退款|待付款|待支付|未支付|未付款|已取消|已关闭|交易关闭|已作废)/;
  const privateLabel = /(?:订单(?:编号|号|[Ii1l][Dd]|编码)|券码|核销码|验证码|流水号|手机号|电话|收货地址|联系人|订单实收|实付金额|时间|日期)/;
  const brands = /小天鹅|美的|海信|海尔|格力|卡萨帝|统帅|华凌|松下|小米|科龙|西门子|飞利浦|苏泊尔|奥克斯|老板|方太|容声|东芝|博世|康佳|长虹|创维|美菱|万和|九阳|云米|华帝|TCL|COLMO|Midea|Haier/i;

  // Combine snippets on the same baseline. A tiny product thumbnail often repeats prices.
  function rowsOf(lines) {
    const parts = lines.slice(0, 3000).map((part, i) => {
      const { x, y, h, text } = typeof part === 'string' ? { text: part } : (part || {});
      const height = Number.isFinite(h) && h > 0 ? h : 0.01;
      return { x: Number.isFinite(x) ? x : 0, h: height, mid: Number.isFinite(y) ? y + height/2 : i,
        text: clean(String(text || '').slice(0, 512)) };
    }).filter(p => p.text).sort((a,b) => a.mid - b.mid);
    const rows = [];
    for (const p of parts) {
      let last = rows[rows.length - 1];
      if (!last || Math.abs(last.mid - p.mid) > 0.52 * Math.max(last.h, p.h)) {
        last = { mid: p.mid, h: p.h, parts: [] };
        rows.push(last);
      }
      last.h = Math.max(last.h, p.h);
      last.parts.push(p);
    }
    return rows.map(row => row.parts.sort((a,b) => a.x-b.x));
  }

  function storeOf(row) {
    const label = /^(?:核销人|核销门店|所属门店|成交门店|门店名称|店铺名称|商户名称|门店)[:：]?/;
    const names = row.map(p => p.text);
    if (label.test(names[0])) names.push(names.join(''));
    for (const name of names) {
      if (!label.test(name) && !/^(?:天猫优品|京东家电|京东电器)/.test(name)) continue;
      const shop = name.replace(label, '');
      if (/^[\p{Script=Han}A-Za-z0-9()·-]{3,60}(?:店|馆|中心|店\)|馆\))$/u.test(shop) &&
          !privateLabel.test(shop) && !/\d{6}/.test(shop)) {
        return shop.replace(/\(/g, '（').replace(/\)/g, '）');
      }
    }
    return '';
  }

  function amountOf(text, next) {
    const match = received.exec(text);
    if (!match) return null;
    let rest = text.slice(match.index + match[0].length).replace(/^(?:款|人民币|\(元\))[:：]?/, '');
    if (!rest || /^[¥￥]$/.test(rest)) rest = next || '';
    const n = rest.match(/^[¥￥]?((?:\d{1,3}(?:,\d{3}){1,2}|\d{1,8})(?:\.\d{1,2})?)(?:元)?$/);
    if (!n) return null;
    const value = Number(n[1].replace(/,/g,''));
    return value > 0 && value < 100000000 ? value : null;
  }

  function describe(rows, notes) {
    const title = rows.flatMap(row => {
      const tallest = Math.max(...row.map(p => p.h));
      return row.filter(p => p.h >= tallest * 0.67 && !privateLabel.test(p.text) &&
        !order.test(p.text) && !/[¥￥]|\d{8}|到手价|核销人|团购$|核销时间|已核销|已支付/.test(p.text) &&
        !storeOf([p])).map(p => p.text);
    }).join('').replace(/[‐‑–—−]/g, '-');
    const brand = (title.match(brands) || [''])[0];
    // Restrict models to product-like fragments, never echo the title, contact or identifiers.
    const models = title.toUpperCase().match(/[A-Z]{1,8}[-_/]?\d[A-Z0-9]*(?:[-_/][A-Z0-9]+)*(?:\+[A-Z]{1,8}[-_/]?\d[A-Z0-9]*(?:[-_/][A-Z0-9]+)*)?/g) || [];
    const model = models.find(m => m.length >= 5 && m.length <= 48 && !/\d{8}|^ID\d|^NO\d/.test(m)) || '';
    if (!brand || !model || /\.{2,}/.test(title)) notes.add('商品名可能被截断，请核对品牌和完整型号。');
    const explicit = rows.map(row => row.map(p => p.text).join('')).join('\n')
      .match(/(?:商品数量[:：]?|[×✕*]|^[xX])([1-9]\d{0,2})(台|套|件|张|单)?$/m);
    const qty = explicit && Number(explicit[1]) > 0 ? Number(explicit[1]) : '';
    if (!explicit) notes.add('请补充订单数量和单位。');
    return { brand, model, qty, unit: explicit?.[2]||'' };
  }

  function parseReportOCR(input) {
    const rows = rowsOf(Array.isArray(input) ? input : []);
    const texts = rows.map(row => row.map(p => p.text).join(''));
    const all = texts.join('\n');
    const kind = /核销明细|核销时间|已核销/.test(all) ? 'redeem' :
      /成交明细|成交订单|已成交|支付成功|已支付|付款成功|交易成功|待核销/.test(all) ? 'sale' : '';
    const notes = new Set(), items = [];
    const stores = new Set(rows.map(storeOf).filter(Boolean));
    if (stores.size > 1) return { store:'', kind, items, notes:['识别到多家门店，请按门店分别粘贴。'] };
    const store = [...stores][0] || '';
    const starts = texts.map((t,i) => order.test(t) ? i : -1).filter(i => i >= 0);
    if (!starts.length) starts.push(0);
    const ids = new Set();
    for (let i = 0; i < starts.length; i++) {
      const start = starts[i], end = starts[i+1] ?? rows.length;
      const block = texts.slice(start, end);
      const record = block.join('\n');
      if (blocked.test(record)) {
        notes.add('碰到退款、撤销或未付款信息，已跳过相关记录，请核查。');
        continue;
      }
      const id = (block[0]?.match(/(?:订单(?:编号|号码?|[Ii1l][Dd0]|编码))[:：]?(\d{8,})/) || [])[1];
      if (id && ids.has(id)) { notes.add('已跳过重复订单，请核对笔数。'); continue; }
      const amounts = block.map((t,k) => amountOf(t,block[k+1])).filter(value => value !== null);
      if (!amounts.length) { notes.add('部分记录未识别到明确实收或实付金额，请手动核对。'); continue; }
      if (amounts.length !== 1) { notes.add('同一记录出现多个金额，已跳过，请按订单分别粘贴。'); continue; }
      const amount = amounts[0];
      if (id) ids.add(id);
      const cut = block.findIndex(t => /^(?:核销券码|核销时间|核销人|核销码|券码|订单实收|实收金额)/.test(t));
      const details = rows.slice(start, cut < 0 ? end : start + cut);
      items.push({ ...describe(details, notes), amount });
    }
    if (!store) notes.add('未能确定门店，请填写完整店名。');
    if (kind === 'redeem') notes.add('已保留你选择的喜报类型。');
    return {store,kind,items,notes:[...notes]};
  }
  root.parseReportOCR = parseReportOCR;
})(typeof window !== 'undefined' ? window : globalThis);
