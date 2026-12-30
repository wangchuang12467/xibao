'use strict';
(()=>{
const $=id=>document.getElementById(id), value=id=>$(id).value.trim();
let action='成交',isVoucher=false,loaded=false,valid=false,dirty=false,snapshot=null,timer;
const mobile=()=>matchMedia('(max-width:850px)').matches;
function toast(message){clearTimeout(timer);$('toast').textContent=message;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2700)}
function note(message){$('note').textContent=message;$('note').hidden=!message}
const data=()=>({region:value('region'),source:value('source'),store:value('store'),action,isVoucher});
const cents=t=>/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(t)?Math.round(Number(t)*100):0;
const quantity=t=>/^[1-9]\d{0,3}$/.test(t)?Number(t):0;
const money=n=>n%100?(n/100).toFixed(2):String(n/100);

function buttons(){
 for (const [id,yes] of Object.entries({sale:action==='成交',redeem:action==='核销',goods:!isVoucher,ticket:isVoucher}))$(id).setAttribute('aria-pressed',String(yes));
 $('coupon').hidden=!isVoucher;$('product').hidden=isVoucher;
 $('add').hidden=$('lines').children.length>=4;
}
const lineValues=()=>[...$('lines').children].map(row=>Object.fromEntries([...row.querySelectorAll('[name]')].map(e=>[e.name,e.value.trim()])));
function fill(items=[{}]){
 $('lines').replaceChildren();
 for(const [index,it] of items.entries()){

  const row=document.createElement('div');row.className='item';
  row.innerHTML=(items.length>1?'<div class="wide lineHead">第 '+(index+1)+' 笔 <button>移除</button></div>':'')+
    '<label class="brandInput">品牌<input name="brand" autocomplete="off" maxlength="14" placeholder="如 美的"></label>'+
    '<label class="nameInput">商品名称<input name="name" autocomplete="off" maxlength="32" placeholder="如 滚筒洗衣机"></label>'+
    '<label class="wide"><span>商品型号 <small>（选填）</small></span><input name="model" maxlength="45" placeholder="留空时海报展示商品名称"></label>'+
    '<label>数量<span class="unit"><input name="qty" inputmode="numeric" maxlength="4" placeholder="输入数量"><select name="unit" aria-label="数量单位"><option>台</option><option>套</option><option>件</option><option>单</option></select></span></label>'+
    '<label>本笔实收（元）<input inputmode="decimal" name="amount" maxlength="10" placeholder="整笔实收金额"></label>';
  Object.entries(it).forEach(([key,v])=>{const field=[...row.querySelectorAll('[name]')].find(f=>f.name===key);if(field)field.value=v});
  if(items.length>1)row.querySelector('button').onclick=()=>{fill(lineValues().filter((_,i)=>i!==index));changed()};
  $('lines').append(row);
 }
 buttons();
}
function compute(){
 const s=data(), items=lineValues(); let problem='',count=0,sum=0,product='';
 s.items=items;
 if(!s.store||!s.region||!s.source)problem='请填写'+[!s.store&&'门店名称',!s.region&&'所属区域',!s.source&&'客资来源'].filter(Boolean).join('、')+'。';
 if(s.isVoucher){
    const paid=cents(value('price')),face=cents(value('face'));count=quantity(value('tickets'));
    s.voucher=value('voucher').replace(/\s*\n\s*/g,'');
    if(!count||!paid||!face||!s.voucher)problem||='请填写券名、实付金额、面值和张数。';
    const stated=s.voucher.match(/抵\s*(\d+(?:\.\d{1,2})?)\s*元/)||s.voucher.match(/(?:^|】)\s*(\d+(?:\.\d{1,2})?)\s*元/);
    if(stated&&face!==cents(stated[1]))problem||='券名金额与面值不一致，请核对。';
    if(paid>face)problem||='请核对实付金额和代金券面值。';
    sum=count*paid;s.countTitle=s.action+'数量（张）';s.unit='张';
    s.rule=(paid?money(paid):'—')+'元抵'+(face?money(face):'—')+'元';
    product=s.rule+(/大家电/.test(s.voucher)?'大家电':'')+'代金券'+s.action+' '+count+' 张';
 }else{
    const mixed=new Set(items.map(it=>it.unit)).size>1||items.every(i=>quantity(i.qty)===1&&i.unit!=='单');
    s.unit=mixed?'单':items[0].unit;
    for(const it of items){
      if(!it.brand||!(it.model||it.name))problem||='请填写品牌和商品名称或型号。';
      if(!quantity(it.qty)||!cents(it.amount))problem||='请逐笔填写正整数数量和实收金额，金额最多两位小数。';
      count+=mixed?1:quantity(it.qty);sum+=cents(it.amount);
    }
    s.countTitle=s.action+(mixed||s.unit==='单'||(!items[0].qty&&items.length===1)?'单数（单）':'数量（'+s.unit+'）');
    product=items.map(it=>{
      const name=it.name||it.model;
      return (name.startsWith(it.brand)?name:it.brand+name)+s.action+' '+it.qty+' '+it.unit;
    }).join('，');
 }
 if(sum>9999999999)problem||='金额过大，请分开制作。';
 const sourceFields=[s.store,s.region,s.source,...(s.isVoucher?[s.voucher]:items.flatMap(i=>[i.brand,i.model,i.name]))];
 if(sourceFields.some(t=>/(?:订单\s*(?:ID|编号|号)|券码|核销码|验证码|手机号|电话|收货地址|联系人|\d{11,})/i.test(t)))problem='请删除订单号、券码或手机号后再生成。';
 const complete=isVoucher?!!(count&&cents(value('price'))):items.every(it=>cents(it.amount));
 s.count=(!isVoucher&&items.some(i=>!quantity(i.qty)))?'—':count||'—';
 s.total=sum&&complete?money(sum):'—';s.problem=problem;
 s.copy=problem?'':['🎉🎉🎉【百日千客·'+s.action+'喜报】','恭喜'+s.region+s.store+'！','📢 承接'+s.source+'引流客资，'+(s.action==='成交'?'成功转化！':'成功到店核销！'),'🔥 '+product,'💰 '+s.action+'金额 '+s.total+' 元','百日千客到店，抖音矩阵破局！'].join('\n');
 return s;
}


function show(kind='picture'){
 $('zoom').hidden=kind!=='picture';$('caption').hidden=kind==='picture';
 for(const id of ['picture','words'])$(id).setAttribute('aria-pressed',String(kind===id));
 $('dimensions').textContent=kind==='picture'?'1440 × 2560 px · PNG':'百日千客 · '+action+'喜报';
}
function needsReview(){return !$('review').hidden&&!$('confirmed').checked}
function render(){
 valid=false;$('save').disabled=$('copyText').disabled=true;
 if(!loaded)return;
 const s=compute();snapshot=s;
 let issue=s.problem;
 $('count').textContent='实收合计';
 $('total').textContent='¥ '+s.total;
 $('reviewText').textContent='我已核对'+action+'信息、数量和实收金额';
 $('copyHeading').textContent=action+'喜报文案';
 if(!issue&&[...document.querySelectorAll('#editor input,#editor textarea')].some(i=>!i.closest('[hidden]')&&i.maxLength>0&&i.value.length>i.maxLength))issue='字段内容超长，请缩短后再试。';
 try{
   if(issue.includes('手机号'))ReportLayout.draw($('canvas'),{...s,store:'请检查隐私信息',region:'',source:'',voucher:'',items:[{brand:'',model:'',name:''}]});
   else ReportLayout.draw($('canvas'),s);
 }catch(e){issue=e.message;ReportLayout.draw($('canvas'),{...s,store:'请缩短文字',region:'',source:'',voucher:'',items:[{brand:'',model:'',name:''}],rule:'—'})}
 $('copy').textContent=issue?'填好门店和商品信息后，文案会显示在这里。':s.copy;
 if(!issue && $('confirmed').checked)note('');
 // A complete import can start an export. Approval is checked at the point of use.
 valid=!issue;
 $('save').disabled=$('copyText').disabled=!valid;
 $('hint').textContent=issue||(needsReview()?'保存或复制时，请核对导入的订单':s.action+' '+s.count+' '+s.unit+'  ·  实收 '+s.total+' 元');
 $('hint').className=dirty&&issue?'error':'';
 if(!$('caption').hidden)show('words');
}
function changed(){dirty=true;$('confirmed').checked=false;render()}
function clearFields(){
 $('store').value='';for(const id of ['voucher','price','face','tickets'])$(id).value='';
 $('review').hidden=true;$('confirmed').checked=false;note('');fill();dirty=false;show();render()
}
$('clear').onclick=()=>{if(dirty)$('warn').showModal();else clearFields()};
$('erase').onclick=()=>{$('warn').close();clearFields();$('store').focus()};
$('add').onclick=()=>{if(lineValues().length>=4)return;fill([...lineValues(),{}]);changed();$('lines').lastElementChild.querySelector('input').focus()};
for(const [id,kind] of [['sale','成交'],['redeem','核销']])$(id).onclick=()=>{
 if(kind===action)return;action=kind;buttons();show();changed()
};
for(const [id,flag] of [['goods',false],['ticket',true]])$(id).onclick=()=>{
 if(isVoucher===flag)return;
 isVoucher=flag;buttons();show();changed()
};
$('editor').addEventListener('input',e=>{if(e.target.id==='confirmed')render();else if(e.target.matches('input,select,textarea'))changed()});
for(const id of ['words','picture'])$(id).onclick=()=>show(id);
function stageVisible(){return $('stage').getBoundingClientRect().top<innerHeight*.35}
$('jump').onclick=()=>{
 if(stageVisible())window.scrollTo({top:0});
 else $('stage').scrollIntoView({block:'start'});
};
addEventListener('scroll',()=>{if(mobile())$('jump').textContent=stageVisible()?'去填写':'看预览'},{passive:true});
function parse(text){
 if(!text)throw Error('请先粘贴订单信息。');
 const fields={};
 const readDetails=/订单(?:ID|号|编码)|核销码|券码|手机号|电话|收货地址|联系人|\d{11,}/i.test(text);
 const tokens=text.trim().split(/(?:^|[\s，、,;；]+)(门店名称|店名|门店|产品|商品名称|商品|数量|实收金额|订单实收|成交金额|核销金额|实收|单张实付|面值|每张面值|金额|单价|价格|标价|货盘价|型号|品牌|客资来源|来源|所属区域|区域)[：:]\s*/u);
 for(let i=1;i<tokens.length;i+=2){
   if(!readDetails&&fields[tokens[i]])throw Error('有重复字段。请按笔添加，或粘贴带订单编号的多笔实收明细。');
   fields[tokens[i]]=tokens[i+1].trim();
 }
 const store=fields.店名||fields.门店名称||fields.门店;
 const product=fields.产品||fields.商品名称||fields.商品;
 if(!product||!store||readDetails){
  const d=parseReportOCR(text.split(/\r?\n/));
  if(!d.items.length||d.items.length>4)throw Error(d.items.length>4?'每张喜报最多 4 笔，请分开粘贴。':d.notes[0]||'请填写店名、商品、数量和实收金额。');
  if(!isVoucher&&d.items.some(it=>it.unit==='张'))throw Error('订单含代金券，请切换为代金券后再粘贴。');
  if(isVoucher&&d.items.length>1)throw Error('代金券请按券种分别填写。');
  return {store:d.store,items:d.items.map(it=>({...it,unit:it.unit||(/\+/.test(it.model)?'套':'台')})),ticket:isVoucher,qty:d.items[0].qty,price:d.items[0].qty===1?d.items[0].amount:'',note:d.notes.join(' ')};
 }
 if(/已退款|退款中|撤销|取消|待付款|未付款|未支付/.test(text))throw Error('请核实订单状态，已跳过这笔记录。');
 const currency=v=>{
   if(!v)return '';
   const m=String(v).trim().match(/^[￥¥]?\s*(\d{1,7}(?:\.\d{1,2})?)\s*元?$/);
   if(!m||!cents(m[1]))throw Error('请每项只填写一个金额，不加逗号，最多保留两位小数。');
   return m[1];
 };
 const totals=[fields.实收,fields.实收金额,fields.订单实收,fields.成交金额,fields.核销金额].filter(Boolean).map(currency);
 if(new Set(totals.map(cents)).size>1)throw Error('文字中有不同的实收金额，请按笔分别填写。');
 const sum=totals[0]||'';
 const count=(fields.数量||'').match(/^([1-9]\d{0,3})\s*(台|套|件|张|单)?$/);
 const ticket=/代金券/.test(product)||count?.[2]==='张'||!!fields.单张实付;
 const qty=count?.[1]||'';
 const clean=product.replace(/^「[^」]*」/,'').trim();
 const model=fields.型号||clean.match(/[A-Za-z]{1,8}[-_/]?\d[A-Za-z0-9/+-]{3,}/)?.[0]||'';
 const brand=fields.品牌||clean.match(/^(美的|小天鹅|海尔|卡萨帝|海信|格力|松下|容声|西门子|TCL|华凌|博世|创维|美菱|小米|东芝|奥克斯|统帅|科龙|华帝|方太|老板|长虹|苏泊尔|康佳|九阳|万和)/i)?.[0]||'';
 const name=clean.replace(brand,'').replace(model,'').trim().replace(/滚筒$/,'滚筒洗衣机');
 const price=currency(fields.单张实付)||(qty==='1'&&cents(sum)?sum:'');
 if(ticket&&price&&qty&&sum&&cents(price)*Number(qty)!==cents(sum))throw Error('单张实付与整笔实收不符，请核对。');
 const face=currency(fields.每张面值||fields.面值||product.match(/抵\s*([0-9.]+)\s*元/)?.[1]);
 return {store,region:fields.所属区域||fields.区域,source:fields.客资来源||fields.来源,ticket,product,price,qty,face,
   items:[{brand,name,model,qty,unit:count?.[2]||(/套装/.test(name)?'套':'台'),amount:cents(sum)?sum:''}],
   note:ticket?'请核对单张实付和面值。':(!qty?'请补充数量。':'')+(!cents(sum)?'请补充本笔实收。':'')};
}
function startImport(t=''){
 $('warning').hidden=true;$('raw').value=t;$('apply').textContent=dirty?'替换当前内容':'填入表单';
 $('importDialog').showModal();$('raw').focus()
}
$('import').onclick=()=>startImport();
$('importDialog').onclose=()=>{$('raw').value=''};
$('apply').onclick=()=>{
 try{
   const d=parse(value('raw'));
   clearFields();isVoucher=d.ticket;$('store').value=d.store||'';
   if(d.region)$('region').value=d.region;if(d.source)$('source').value=d.source;
   if(d.ticket){
     $('tickets').value=String(d.qty||'');$('voucher').value=d.product||'';
     $('price').value=d.price||'';$('face').value=d.face||'';
   }else fill(d.items);
   buttons();$('review').hidden=false;note(d.note||'');changed();$('importDialog').close();toast(valid?'已填入，保存时可核对订单':'已填入，请补全订单信息');
 }catch(e){$('warning').textContent=e.message;$('warning').hidden=false}
};
document.addEventListener('paste',e=>{
 if(document.querySelector('dialog[open]'))return;
 const text=e.clipboardData?.getData('text/plain')||'';
 if(e.clipboardData?.files?.length){e.preventDefault();toast('请先在相册提取截图文字，再粘贴订单。');return}
 if((/(?:门店名称|店名|门店)[：:]/.test(text)&&/(?:产品|商品名称|商品)[：:]/.test(text))||/\n/.test(text)&&/订单实收/.test(text)){
  e.preventDefault();if(text.length>7000){toast('文字太长，请分开粘贴。');return}startImport(text)
 }
});
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
async function copy(text,message){
 try{await navigator.clipboard.writeText(text);toast(message)}
 catch(e){
   $('manualText').value=text;$('manual').showModal();$('manualText').focus();$('manualText').select();
   try{if(document.execCommand('copy')){$('manual').close();toast(message)}}catch{}
 }
}
const isPreview=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
$('share').hidden=location.protocol==='file:'||isPreview;
if(isPreview)document.querySelector('.local').textContent='电脑预览 · 此地址无法分享';
$('share').onclick=()=>copy(location.origin+location.pathname,'已复制网址，不含订单信息');
function requestExport(kind){
 if(!loaded)return;
 if(!valid){
   if(kind==='zoom' && !needsReview())enlarge();
   else toast($('hint').textContent);
   return
 }
 if(!needsReview()){finishExport(kind);return}
 const s=snapshot;
 $('verifyTitle').textContent='核对'+s.action+'信息';
 $('verifyStore').textContent=s.store;
 $('verifySource').textContent=s.region+' · '+s.source;
 const lines=s.isVoucher
   ? [[s.voucher,s.rule+' × '+s.count+' 张']]
   : s.items.map(it=>[
       [it.brand,it.name,it.model].filter(Boolean).join(' '),
       it.qty+' '+it.unit+' · 实收 '+money(cents(it.amount))+' 元'
     ]);
 $('verifyItems').replaceChildren(...lines.map(([name,details])=>{
   const li=document.createElement('li'),sum=document.createElement('span');
   sum.textContent=details;li.append(name,sum);return li;
 }));
 $('verifyCount').textContent=s.action+' '+s.count+' '+s.unit;
 $('verifyTotal').textContent='实收 '+s.total+' 元';
 $('approve').textContent={save:'确认并保存',copy:'确认并复制',zoom:'确认并查看'}[kind];
 $('approve').onclick=()=>{
   $('verify').close();
   if(!valid||JSON.stringify(compute())!==JSON.stringify(s)){toast('内容有变动，请重新核对');return}
   $('confirmed').checked=true;render();
   finishExport(kind);
 };
 $('verify').showModal()
}
$('editOrder').onclick=()=>{$('verify').close();$('editor').scrollIntoView({block:'start'})};
function finishExport(kind){
 if(!valid||needsReview())return;
 if(kind==='copy')copy(snapshot.copy,'文案已复制');
 else if(kind==='zoom'||touch())enlarge();
 else save()
}
$('copyText').onclick=()=>requestExport('copy');
$('zoom').onclick=()=>requestExport('zoom');
$('save').onclick=()=>requestExport('save');
const touch=()=>navigator.maxTouchPoints>0||mobile();
const filename=()=>snapshot.store.replace(/[\\/:*?"<>|]/g,'')+'-'+action+'喜报.png';
let imageFile=null;
function imageHelp(message){
 $('imageHelp').textContent=message;
 $('imageHelp').hidden=!message
}
function enlarge(){
 if(!loaded||needsReview())return;
 const url=$('canvas').toDataURL('image/png');
 if(!url.startsWith('data:image/png')){toast('图片生成失败，请重试');return}
 $('large').src=url;
 imageFile=null;
 $('imageShare').hidden=$('copyImage').hidden=true;
 $('download').hidden=!valid;
 $('photoTitle').textContent=valid?(touch()?'长按图片，保存到相册':'高清喜报'):'预览 · 请先补全并核对信息';
 imageHelp(valid&&touch()?'也可下载 PNG 文件。':'');
 $('light').showModal();
 if(!valid||!touch())return;
 // Use the exact preview PNG. Re-encoding the canvas asynchronously can delay the
 // native actions until after a tap, or race the next order on a slow phone.
 try{
   const raw=atob(url.slice(url.indexOf(',')+1));
   const bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   imageFile=new File([bytes],filename(),{type:'image/png'});
   if(window.ClipboardItem&&navigator.clipboard?.write)$('copyImage').hidden=false;
   if(navigator.share&&navigator.canShare?.({files:[imageFile]}))$('imageShare').hidden=false;
 }catch{/* The preview still supports long-press and download in embedded browsers. */}
 if(!$('imageShare').hidden)imageHelp('点「系统分享」也可存储图像。');
 else if(!$('copyImage').hidden)imageHelp('可复制图片，粘贴到聊天窗口。');
}
$('light').onclose=()=>{imageFile=null;$('large').removeAttribute('src')};
$('imageShare').onclick=async()=>{
 if(!imageFile||!valid||needsReview())return;
 try{await navigator.share({files:[imageFile]})}
 catch(e){if(e.name!=='AbortError')imageHelp('无法打开系统分享，请长按图片保存或下载 PNG。')}
};
$('copyImage').onclick=async()=>{
 if(!imageFile||!valid||needsReview())return;
 try{
   await navigator.clipboard.write([new ClipboardItem({'image/png':imageFile})]);
   imageHelp('图片已复制，可以粘贴到聊天窗口。');
 }catch{imageHelp('无法复制图片，请长按图片保存或下载 PNG。')}
};
function save(){
 if(!valid||needsReview())return;
 const a=document.createElement('a');
 const blobURL=imageFile?URL.createObjectURL(imageFile):null;
 a.href=blobURL||($('light').open?$('large').src:$('canvas').toDataURL('image/png'));
 a.download=filename();
 document.body.appendChild(a);a.click();a.remove();
 if(blobURL)setTimeout(()=>URL.revokeObjectURL(blobURL),60000);
 if(!$('light').open)toast('已请求下载高清图片');
 else if(touch())imageHelp('若没有弹出下载提示，请长按海报保存。')
}
$('download').onclick=save;
clearFields();
ReportLayout.font.then(()=>{if(loaded)render()});
ReportLayout.ready.then(()=>{loaded=true;render();document.body.dataset.ready='1'}).catch(()=>{$('hint').textContent='模板加载失败，请刷新页面重试。';$('hint').className='error'});
})();

// Cache the blank application only, leaving the current order in memory.
if ('serviceWorker' in navigator && location.protocol !== 'file:' && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./offline.js', {scope:'./',updateViaCache:'none'})
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        const badge = document.querySelector('.local');
        if (badge && badge.lastChild) badge.lastChild.textContent = '本机处理 · 离线可用';
      }).catch(() => {});
  });
}
