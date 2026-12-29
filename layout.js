'use strict';
// One immutable local template and a separate type layer. CSS pixels equal final PNG pixels.
window.ReportLayout=(()=>{
 const base=new Image(), red='#af0c07', dark='#6d1610';
 base.src='sale.webp';
 const font=document.fonts.load('900 55px Poster','浙江上海区域成交核销').catch(()=>[]);
 const ready=Promise.all([base.decode(),Promise.race([font,new Promise(resolve=>setTimeout(resolve,4500))])]);
 function gradient(c,y,h,colors) {
   const g=c.createLinearGradient(0,y,0,y+h);
   colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
   return g;
 }
 function type(c,x,y,value,size,maxWidth,color=red,numeric=false,min=29) {
   value=String(value);
   const font=n=>numeric?'bold '+n+'px Arial':'900 '+n+'px Poster, "PingFang SC", sans-serif';
   c.font=font(size);
   while(c.measureText(value).width>maxWidth && size>min)c.font=font(--size);
   if(c.measureText(value).width>maxWidth+0.5)throw Error('这段文字较长，请缩短后再保存。');
   c.textAlign='center';c.textBaseline='alphabetic';
   const measure=c.measureText(value);
   y+=Math.round((measure.actualBoundingBoxAscent-measure.actualBoundingBoxDescent)/2);
   c.fillStyle=color;
   if(numeric){c.strokeStyle=color;c.lineWidth=Math.max(1,size*.025);c.strokeText(value,x,y)}
   c.fillText(value,x,y);
 }
 function wrap(c,s,w,n,limit=3) {
   const a=[...s]; let rows=[];
   for(;n>=30;n--){
     c.font='900 '+n+'px Poster, "PingFang SC", sans-serif'; rows=[];
     let row='';
     for(const l of a){
       if(row && c.measureText(row+l).width>w){rows.push(row);row=''}
       row+=l;
     }
     if(row)rows.push(row);
     if(rows.length<=limit)return {rows,n};
   }
   throw Error('文字超出喜报范围，请缩短门店名或商品名。');
 }
 function redeem(c){
   // Red plaque on the printed headline, with live typesetting for the second template.
   c.save();c.translate(715,664);c.rotate(-.106);
   c.beginPath();c.roundRect(-659,-178,1318,358,70);
   c.fillStyle=gradient(c,-178,357,['#fe4920','#c50a04','#a70003']);c.shadowBlur=20;c.shadowColor='#86030090';c.shadowOffsetY=11;c.fill();
   c.shadowColor='transparent';c.lineWidth=11;c.strokeStyle=gradient(c,-180,365,['#ffecae','#ff971e','#ffcd71']);c.stroke();
   c.beginPath();c.roundRect(-640,-160,1280,320,54);c.lineWidth=2;c.strokeStyle='#ffbf68';c.stroke();
   c.transform(1,0,-.09,1,0,0);
   const title='核销喜报';
   c.font='900 286px Poster';c.textAlign='center';c.lineJoin='round';c.textBaseline='alphabetic';
   for(let i=13;i>=0;i-=1){
     c.lineWidth=8;c.strokeStyle=i?'#9a1000':'#fff9d1';c.strokeText(title,0,99+i);
     c.fillStyle=i?'#d98219':gradient(c,-145,275,['#fff8cf','#fff1bb','#ffcc74','#fff5c6']);c.fillText(title,0,99+i);
   }
   c.restore();
   c.save();c.beginPath();c.roundRect(458,1402,520,126,21);c.fillStyle=gradient(c,1402,126,['#d91804','#c90b02','#b00b02']);c.fill();
   type(c,720,1466,'核销详情',102,497,'#fff5d7');c.restore();
 }
 function draw(canvas,s) {
   const c=canvas.getContext('2d',{alpha:false});
   if(!c.roundRect)c.roundRect=function(x,y,w,h,r){this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
   c.drawImage(base,0,0,1440,2560);
   if(s.action==='核销')redeem(c);
   const shop=s.store||'门店名称',src=s.source||'客资来源',region=s.region||'所属区域';
   let split=shop.length>12 && shop.match(/^(.{4,14})([（(].{1,20}[）)])$/u);
   let shopLines=split?split.slice(1):wrap(c,shop,1120,Math.min(101,Math.floor(1110/Math.min(15,[...shop].length))),2).rows;
   const two=shopLines.length>1,ry=two?951:969;
   c.font='900 64px Poster';
   const px=720-10-c.measureText(region).width/2;
   c.save();c.translate(px,ry-5);c.rotate(-Math.PI/4);c.fillStyle=dark;
   c.beginPath();c.arc(0,0,23,Math.PI,2.5*Math.PI);c.lineTo(-23,23);c.closePath();c.fill();
   c.fillStyle='#ffe7d2';c.beginPath();c.arc(0,0,9,0,7);c.fill();c.restore();
   type(c,751,ry,region,64,1030,dark);
   type(c,720,two?1047:1093,shopLines[0],two?94:101,1115);
   if(two)type(c,720,1141,shopLines[1],80,1118);
   type(c,720,two?1238:1221,'客资来源：'+src,two?54:59,1090,dark);
   type(c,415,1660,s.countTitle,55,548,dark);
   type(c,1031,1660,s.action+'金额（元）',55,548,dark);
   type(c,415,1791,s.count,153,540,red,true);
   type(c,1031,1791,s.total,153,536,red,true);
   type(c,415,1974,s.isVoucher?'代金券':'品牌',55,540,dark);
   type(c,1031,1974,s.isVoucher||s.items.every(it=>!it.model && it.name)?'商品名称':s.items.some(it=>!it.model && it.name)?'型号 / 商品名称':'型号',55,540,dark);
   if(s.isVoucher){
      type(c,415,2110,s.rule,76,545);
      const name=s.voucher||'代金券名称';
      const {rows,n}=wrap(c,name,541,63,3);
      const spacing=Math.min(60,n*1.22);
      rows.forEach((r,i)=>type(c,1031,2110+(i-(rows.length-1)/2)*spacing,r,Math.min(n,rows.length===3?51:65),545));
   }else{
     const items=s.items;
     const size=[0,96,68,49,39][items.length];
     const step=[0,0,90,62,48][items.length];
     items.forEach((it,i)=>{
        const y=2111+step*(i-(items.length-1)/2);
        const model=it.model||it.name||'商品型号';
        type(c,415,y,it.brand||'品牌名称',size,526);
        if(items.length===1 && model.length>14){
          const {rows,n}=wrap(c,model,535,61,3);
          rows.forEach((r,i)=>type(c,1031,y+(i-(rows.length-1)/2)*60,r,rows.length===3?Math.min(51,n):n,540));
        } else type(c,1031,y,model,Math.min(size,62),540,red,/^[A-Za-z0-9+._/() -]+$/.test(model),26);
     });
   }
 }
 return {ready,draw,font};
})();
