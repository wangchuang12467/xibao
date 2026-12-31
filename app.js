'use strict';
(()=>{
const $=id=>document.getElementById(id), value=id=>$(id).value.trim();
let redeemed=false,fontMode='system',loaded=false,valid=false,dirty=false,snapshot=null,timer;
const mobile=()=>matchMedia('(max-width:850px)').matches;
const touch=()=>navigator.maxTouchPoints>0||mobile();
function toast(message){clearTimeout(timer);$('toast').textContent=message;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3000)}
function note(message){$('note').textContent=message;$('note').hidden=!message}
const cents=t=>/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(t)?Math.round(Number(t)*100):0;
const quantity=t=>/^[1-9]\d{0,3}$/.test(t)?Number(t):0;
const money=n=>String(n/100);
const ticket=/代金券|团购券|团购劵|代金劵|抵扣券|抵用券|现金券|优惠券|提货券|兑换券|礼品券|预售券|通用券|满减券|体验券|\d+\s*元?\s*[抵代]\s*\d+/;
const unresolved=/待核销|待使用|未使用券|未完成核销|未核销|部分核销|核销中|核销未完成|待到店|未到店|尚未核销|核销失败|取消核销|已撤销|核销已撤销|核销已退|已退款|退款中|退款成功|未付款|未支付|已取消|待付款|待支付|已作废|仅购券|仅售券/;
const ticketError='仅售券不出喜报。到店核销后，请填实际成交商品和实收金额。';
const pendingError='请先核实订单状态。团购券到店核销完成后才可制作。';
function buttons(){
 $('sale').setAttribute('aria-pressed',String(!redeemed));
 $('redeem').setAttribute('aria-pressed',String(redeemed));
 $('redemption').hidden=!redeemed;
 $('step2').placeholder=redeemed?'顾客如何到店核销，实际抵扣多少？':'到店后如何选购？';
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
    '<label class="wide"><span>商品型号 <small>（选填）</small></span><input name="model" maxlength="45" placeholder="已填商品名称时，型号仅用于核对"></label>'+
    '<label>数量<span class="unit"><input name="qty" inputmode="numeric" maxlength="4" placeholder="输入数量"><select name="unit" aria-label="数量单位"><option>台</option><option>套</option><option>件</option><option>单</option></select></span></label>'+
    '<label>本笔实收（元）<input inputmode="decimal" name="amount" maxlength="10" placeholder="整笔实收金额"></label>';
  Object.entries(it).forEach(([key,v])=>{const field=[...row.querySelectorAll('[name]')].find(f=>f.name===key);if(field)field.value=v});
  if(items.length>1)row.querySelector('button').onclick=()=>{fill(lineValues().filter((_,i)=>i!==index));changed()};
  $('lines').append(row);
 }
 buttons();
}
function compute(){
 const s={region:value('region'),store:value('store'),source:value('source'),redeemed,
   items:lineValues(),steps:['step1','step2','step3'].map(value),benefit:redeemed?value('benefit'):'',
   completed:redeemed&&$('completed').checked};
 let problem='',sum=0;
 const missing=[!s.store&&'门店名称',!s.region&&'所属区域',!s.source&&'已核实的客资来源'].filter(Boolean);
 if(missing.length)problem='请填写'+missing.join('、')+'。';
 const products=[];
 for(const it of s.items){
   if(!it.brand||!(it.model||it.name))problem||='请填写实际成交商品的品牌和名称或型号。';
   if(!quantity(it.qty)||!cents(it.amount))problem||='请填写实际数量和实收金额，金额最多两位小数。';
   const name=it.name||it.model;
   products.push((name.startsWith(it.brand)?name:it.brand+name)+it.qty+it.unit);
   sum+=cents(it.amount);
 }
 s.total=sum&&s.items.every(i=>cents(i.amount))?money(sum):'—';
 s.product=products.join('、');
 s.count=s.items.map(it=>it.qty+it.unit).join('、');
 const goods=s.items.map(i=>[i.brand,i.name,i.model].join('')).join('、');
 const all=[s.store,s.region,s.source,goods,s.benefit,...s.steps];
 if(sum>9999999999)problem||='金额超出范围，请核实。';
 if(s.steps.some(t=>!t))problem||='请核实并填全客户到店经过的三行内容。';
 if(s.steps.some(t=>/^(?:待核实|待确认|待调研|不清楚|未知|不详|暂无|未确认|无|[.。…？?\s—-]+)$/.test(t)))problem||='还有未核实的内容，请先向门店了解实际经过。';
 if(redeemed&&!s.benefit)problem||='请填写本次实际核销的券和规则。';
 if(redeemed&&!s.completed)problem||='请先确认顾客已到店并完成本次核销。';
 if(!redeemed&&[...s.steps,s.source].some(t=>ticket.test(t)||/购券|买券|用券|核销|团购下单/.test(t)))problem='涉及团购券，请切换到「团购核销」并核实到店情况。';
 if(ticket.test(goods.replace(/\s/g,''))||s.items.some(it=>/[券劵]$/.test(it.name)))problem=ticketError;
 if(all.some(t=>unresolved.test(t)))problem=pendingError;
 if(all.some(t=>/(?:订单\s*(?:ID|编号|号)|券码|核销码|验证码|手机号|电话|收货地址|联系人|\d{11,})/i.test(t.replace(/[\s-]/g,''))))problem='请删除订单号、券码或手机号后再生成。';
 if(all.some(t=>/[\u0000-\u001f\u2028\u2029\ufffd]|\p{Extended_Pictographic}/u.test(t)))problem||='模板文字请勿使用表情或特殊控制符。';
 if([...document.querySelectorAll('#editor input')].some(i=>!i.closest('[hidden]')&&i.maxLength>0&&i.value.length>i.maxLength))problem||='字段内容超长，请核对后再试。';
 if(!problem){
   try{s.lines=ReportLayout.prepare(s,fontMode)}catch(e){problem=e.message}
 }
 s.problem=problem;
 s.copy=problem?'':[
   '🎉🎉🎉【百日千客·成交喜报】','恭喜'+s.region+s.store+'！',
   '📢 承接'+s.source+(redeemed?'「'+s.benefit+'」':'')+'引流客资，成功转化！',
   '🔥 '+(redeemed?s.benefit+'成功到店转化':'成交')+s.product,
   '💰 成交金额 '+s.total+' 元','百日千客到店，抖音矩阵破局！'
 ].join('\n');
 return s;
}
function show(kind='picture'){
 $('zoom').hidden=kind!=='picture';$('caption').hidden=kind==='picture';
 for(const id of ['picture','words'])$(id).setAttribute('aria-pressed',String(kind===id));
 $('dimensions').textContent=kind==='picture'?'1440 × 2560 px · PNG · '+({yahei:'微软雅黑',noto:'Noto Sans SC',system:'系统黑体'})[fontMode]:'百日千客 · 成交喜报';
}
function needsReview(){return !$('confirmed').checked}
function render(){
 valid=false;$('save').disabled=$('savePpt').disabled=$('copyText').disabled=$('zoom').disabled=true;
 if(!loaded)return;
 const s=compute();snapshot=s;
 const issue=s.problem;
 valid=!issue;
 $('total').textContent='¥ '+s.total;
 $('confirmed').disabled=!valid;
 if(!valid)$('confirmed').checked=false;
 const reviewed=valid&&!needsReview();
 $('copy').textContent=reviewed?s.copy:'核实并确认门店、商品实收和客户经过后，文案会显示在这里。';
 $('zoom').disabled=$('magnify').hidden=!valid;
 ReportLayout.draw($('canvas'),reviewed?s.lines:null,fontMode);
 $('save').disabled=$('savePpt').disabled=$('copyText').disabled=!valid;
 $('hint').textContent=issue||(needsReview()?'请核对信息和客户经过，确认后生成喜报。':'成交 '+s.count+'  ·  实收 '+s.total+' 元');
 $('hint').className=dirty&&issue?'error':'';
 if(reviewed)note('');
 show($('caption').hidden?'picture':'words');
}
function changed(){dirty=true;$('confirmed').checked=false;render()}
function clearFields(){
 for(const id of ['store','source','step1','step2','step3','benefit'])$(id).value='';
 $('completed').checked=$('confirmed').checked=false;note('');fill();dirty=false;show();render()
}
$('clear').onclick=()=>{if(dirty)$('warn').showModal();else clearFields()};
$('erase').onclick=()=>{$('warn').close();clearFields();$('store').focus()};
$('add').onclick=()=>{if(lineValues().length>=4)return;fill([...lineValues(),{}]);changed();$('lines').lastElementChild.querySelector('input').focus()};
for(const [id,flag] of [['sale',false],['redeem',true]])$(id).onclick=()=>{
 if(flag===redeemed)return;
 redeemed=flag;$('completed').checked=false;$('benefit').value='';buttons();show();changed()
};
$('editor').addEventListener('input',e=>{
 if(e.target.id==='confirmed')render();
 else if(e.target.matches('input,select,textarea')){
   if(e.target.id!=='completed')$('completed').checked=false;
   changed();
 }
});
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
 // Keep the three verified facts and voucher rules out of OCR and amount parsing.
 text=text.split(/\r?\n/).filter(line=>{
   const fact=line.match(/^\s*(第一步|第二步|第三步|券名及抵扣规则|券名及规则)[：:]\s*(.*)$/);
   if(!fact)return true;
   if(fields[fact[1]])throw Error('请只填写一位客户的到店经过。');
   fields[fact[1]]=fact[2].trim();return false;
 }).join('\n');
 if(unresolved.test(text)||/撤销成功|交易关闭/.test(text))throw Error(pendingError);
 const details=/订单(?:ID|号|编码)|核销码|券码|手机号|电话|收货地址|联系人|\d{11,}/i.test(text);
 const tokens=text.trim().split(/(?:^|[\s，、,;；]+)(门店名称|店名|门店|产品|商品名称|商品|数量|实收金额|订单实收|成交金额|核销金额|实收|单张实付|面值|每张面值|金额|单价|价格|标价|货盘价|型号|品牌|客资来源|来源|所属区域|区域|状态|订单状态)[：:]\s*/u);
 for(let i=1;i<tokens.length;i+=2){
   if(!details&&fields[tokens[i]])throw Error('有重复字段。请按笔添加，或粘贴带订单编号的多笔实收明细。');
   fields[tokens[i]]=tokens[i+1].trim();
 }
 const store=fields.店名||fields.门店名称||fields.门店;
 const product=fields.产品||fields.商品名称||fields.商品;
 const steps=[fields.第一步||'',fields.第二步||'',fields.第三步||''];
 const benefit=fields.券名及抵扣规则||fields.券名及规则||'';
 const d={store,steps,benefit,redeem:!!benefit||/核销明细|核销时间|核销成功|已核销|已到店核销/.test(text)||steps.some(t=>ticket.test(t)||/用券|核销/.test(t))};
 if(ticket.test(text)||fields.单张实付||fields.面值||fields.每张面值||/张$/.test(fields.数量||'')||/[券劵]$/.test(product||''))throw Error(ticketError);
 if(!product||!store||details){
   const ocr=parseReportOCR(text.split(/\r?\n/));
   if(!ocr.items.length||ocr.items.length>4)throw Error(ocr.items.length>4?'每张喜报最多 4 笔，请分开粘贴。':ocr.notes[0]||'请填写店名、实际商品、数量和实收。');
   if(ocr.items.some(it=>it.unit==='张'))throw Error(ticketError);
   return {...d,store:ocr.store,items:ocr.items.map(it=>({...it,unit:it.unit||(/\+/.test(it.model)?'套':'台')})),note:ocr.notes.join(' ')};
 }
 const currency=v=>{
   if(!v)return '';
   const m=String(v).trim().match(/^[￥¥]?\s*(\d{1,7}(?:\.\d{1,2})?)\s*元?$/);
   if(!m||!cents(m[1]))throw Error('请每项只填写一个金额，不加逗号，最多保留两位小数。');
   return m[1];
 };
 const totals=[fields.实收,fields.实收金额,fields.订单实收,fields.成交金额].filter(Boolean).map(currency);
 if(new Set(totals.map(cents)).size>1)throw Error('文字中有不同的实收金额，请按笔分别填写。');
 const sum=totals[0]||'';
 const count=(fields.数量||'').match(/^([1-9]\d{0,3})\s*(台|套|件|张|单)?$/);
 const qty=count?.[1]||'';
 const clean=product.replace(/^「[^」]*」/,'').trim();
 const model=fields.型号||clean.match(/[A-Za-z]{1,8}[-_/]?\d[A-Za-z0-9/+-]{3,}/)?.[0]||'';
 const brand=fields.品牌||clean.match(/^(美的|小天鹅|海尔|卡萨帝|海信|格力|松下|容声|西门子|TCL|华凌|博世|创维|美菱|小米|东芝|奥克斯|统帅|科龙|华帝|方太|老板|长虹|苏泊尔|康佳|九阳|万和)/i)?.[0]||'';
 const name=clean.replace(brand,'').replace(model,'').trim().replace(/滚筒$/,'滚筒洗衣机');
 return {...d,region:fields.所属区域||fields.区域,source:fields.客资来源||fields.来源,
   items:[{brand,name,model,qty,unit:count?.[2]||(/套装/.test(name)?'套':'台'),amount:cents(sum)?sum:''}],
   note:(!qty?'请补充实际数量。':'')+(!cents(sum)?'请补充本笔实收。':'')};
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
   clearFields();redeemed=redeemed||d.redeem;$('store').value=d.store||'';
   if(d.region)$('region').value=d.region;if(d.source)$('source').value=d.source;
   d.steps.forEach((v,i)=>$('step'+(i+1)).value=v);
   $('benefit').value=d.benefit;
   fill(d.items);note(d.note||'');changed();$('importDialog').close();toast('已填入，请核实客户经过和成交信息。');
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
 if(!loaded||!valid){toast($('hint').textContent);return}
 if(!needsReview()){finishExport(kind);return}
 const s=snapshot;
 $('verifyTitle').textContent=redeemed?'核对到店核销情况':'核对门店成交情况';
 $('verifyStore').textContent=s.store;
 $('verifySource').textContent=s.region+' · '+s.source;
 $('verifyItems').replaceChildren(...s.items.map(it=>{
   const li=document.createElement('li'),sum=document.createElement('span');
   sum.textContent=it.qty+' '+it.unit+' · 实收 '+money(cents(it.amount))+' 元';
   li.append([it.brand,it.name,it.model].filter(Boolean).join(' '),sum);return li;
 }));
 $('verifyCount').textContent='成交 '+s.count;
 $('verifyTotal').textContent='实收 '+s.total+' 元';
 $('verifySteps').replaceChildren(...s.steps.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
 $('verifyFacts').textContent=(s.redeemed?'本次已到店核销「'+s.benefit+'」。':'')+'请确认已向门店核实以上三行经过和成交信息。';
 $('approve').textContent={save:'已核实，保存',ppt:'已核实，导出',copy:'已核实，复制',zoom:'已核实，查看'}[kind];
 $('approve').onclick=()=>{
   $('verify').close();
   if(!valid||JSON.stringify(compute())!==JSON.stringify(s)){changed();toast('内容已变动，请重新核对');return}
   $('confirmed').checked=true;render();finishExport(kind);
 };
 $('verify').showModal()
}
$('editOrder').onclick=()=>{$('verify').close();$('editor').scrollIntoView({block:'start'})};
function canExport(){
 if(!valid||needsReview())return false;
 if(JSON.stringify(compute())!==JSON.stringify(snapshot)){changed();toast('内容已变动，请重新核对');return false}
 return true;
}
function finishExport(kind){
 if(!canExport())return;
 if(kind==='copy')copy(snapshot.copy,'文案已复制');
 else if(kind==='ppt')powerPoint();
 else if(kind==='zoom'||touch())enlarge();else save()
}
$('copyText').onclick=()=>requestExport('copy');
$('zoom').onclick=()=>requestExport('zoom');
$('save').onclick=()=>requestExport('save');
$('savePpt').onclick=()=>requestExport('ppt');
const filename=(ext='png')=>snapshot.store.replace(/[\\/:*?"<>|]/g,'')+'-百日千客成交喜报.'+ext;
let pptFile=null;
function downloadPpt(){
 if(!pptFile||!canExport())return;
 const url=URL.createObjectURL(pptFile),a=document.createElement('a');
 a.href=url;a.download=filename('pptx');document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function powerPoint(){
 try{
   const data=ReportPPT.toBlob(snapshot.lines,snapshot.copy);
   pptFile=new File([data],filename('pptx'),{type:data.type});
   if(!touch()){downloadPpt();pptFile=null;return}
   let share=false;
   try{share=!!navigator.share&&!!navigator.canShare?.({files:[pptFile]})}catch{}
   $('sharePpt').hidden=!share;
   $('fileHelp').textContent=share?'可通过「系统分享」存储到手机文件。':'若微信无法下载，请在填写前用手机浏览器打开网址。';
   $('fileDialog').showModal();
 }catch(e){toast('导出失败，请检查填写内容或换用系统浏览器。')}
}
$('fileDialog').onclose=()=>{pptFile=null};
$('downloadPpt').onclick=downloadPpt;
$('sharePpt').onclick=async()=>{
 if(!pptFile||!canExport())return;
 try{await navigator.share({files:[pptFile]})}catch(e){if(e.name!=='AbortError')$('fileHelp').textContent='无法打开系统分享，请点「下载 PPTX」。'}
};
let imageFile=null;
function imageHelp(message){
 $('imageHelp').textContent=message;
 $('imageHelp').hidden=!message
}
function enlarge(){
 if(!canExport())return;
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
 if(!imageFile||!canExport())return;
 try{await navigator.share({files:[imageFile]})}
 catch(e){if(e.name!=='AbortError')imageHelp('无法打开系统分享，请长按图片保存或下载 PNG。')}
};
$('copyImage').onclick=async()=>{
 if(!imageFile||!canExport())return;
 try{
   await navigator.clipboard.write([new ClipboardItem({'image/png':imageFile})]);
   imageHelp('图片已复制，可以粘贴到聊天窗口。');
 }catch{imageHelp('无法复制图片，请长按图片保存或下载 PNG。')}
};
function save(){
 if(!canExport())return;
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
function setFonts(mode){
 fontMode=mode;
 document.body.dataset.font=mode;
 $('fontSelect').hidden=mode==='yahei';
 render();
}
$('fontSelect').onclick=()=>$('fontFiles').click();
$('fontFiles').onchange=async()=>{
 if(!$('fontFiles').files.length)return;
 $('fontStatus').textContent='正在核对字体…';$('fontSelect').disabled=true;
 try{
   await ReportFonts.importFiles($('fontFiles').files);setFonts('yahei');$('fontStatus').textContent='';toast('已载入微软雅黑常规和粗体。');
 }catch(e){$('fontStatus').textContent=e.message+' 仍可直接保存图片。'}
 finally{$('fontFiles').value='';$('fontSelect').disabled=false}
};
clearFields();
// A slow font request must never block export. Keep a reviewed poster stable.
const deadline=new Promise(resolve=>setTimeout(()=>resolve('system'),2400));
Promise.all([ReportLayout.ready,Promise.race([ReportFonts.ready,deadline])]).then(([,mode])=>{
 loaded=true;setFonts(mode);document.body.dataset.ready='1';
 if(mode==='system')ReportFonts.ready.then(late=>{
   if(fontMode==='system'&&late!=='system'&&needsReview()&&!$('verify').open)setFonts(late);
 });
}).catch(()=>{$('hint').textContent='模板加载失败，请刷新页面重试。';$('hint').className='error'});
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
