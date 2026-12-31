'use strict';
// The PPT slide is 540 x 960 pt. Each template point is 8/3 output pixels.
window.ReportLayout=(()=>{
 const image=new Image();
 image.src=ReportPPT.background;
 const ready=image.decode();
 const cream='#FFF5DE';
 // label, x anchor, centre y, width, points, weight, colour, alignment, lines
 const fields=[
   ['所属区域',720,874,1288,26,700,'#FFDA88','center',1],
   ['门店全称',720,1026,1344,28,700,cream,'center',2],
   ['商品及数量',720,1285,1132,23,700,'#7E1F0F','center',2],
   ['成交金额',904,1569,780,88,700,'#C91209','right',1],
   ['客资来源',406,1880,974,21,700,cream,'left',1],
   ['第 1 行经过',196,2010,1176,21,400,cream,'left',1],
   ['第 2 行经过',196,2124,1176,21,400,cream,'left',1],
   ['第 3 行经过',196,2238,1176,21,700,'#FFEA99','left',1]
 ];
 const font=f=>f[5]+' '+(f[4]*8/3)+'px "ReportYaHei"';
 const ctx=document.createElement('canvas').getContext('2d');
 function fit(text,f,available){
   const [label,,,max,points,,,,rows]=f;
   const px=points*8/3;
   if(available)ctx.font=font(f);
   // When the font is unavailable, only estimate line breaks for the editable
   // PowerPoint. Never draw or export an image with a typographic substitute.
   const width=t=>available?ctx.measureText(t).width:
     Array.from(t).reduce((n,c)=>n+px*(!/^[\x20-\x7e]$/.test(c)?1:/[ .,ilI:]/.test(c)?.32:/[WM]/.test(c)?.98:/[A-Z]/.test(c)?.73:.62),0);
   if(width(text)<=max+.1)return text;
   if(rows===2){
     const chars=Array.from(text), candidates=[];
     for(let i=1;i<chars.length;i++){
       const a=chars.slice(0,i).join(''),b=chars.slice(i).join('');
       if(/[（(【]$/.test(a)||/^[）)】、，]/.test(b)||/[a-z\d]$/i.test(a)&&/^[a-z\d]/i.test(b)||/\d$/.test(a)&&/^[台件套单]/.test(b))continue;
       const wa=width(a),wb=width(b);
       if(Math.max(wa,wb)>max+.1)continue;
       candidates.push({value:a+'\n'+b,score:Math.abs(wa-wb)-(/^[（(]/.test(b)||/、$/.test(a)?max:0)});
     }
     if(candidates.length)return candidates.sort((a,b)=>a.score-b.score)[0].value;
   }
   if(label==='成交金额')throw Error('实收超出原稿金额栏，请核对或按实际订单分开制作。请勿改小金额。');
   if(label==='门店全称')throw Error('门店全称超出原稿两行，请核对全名，不要截断。');
   throw Error(label+'超出原稿，请在保留事实的前提下精简文字。');
 }
 function prepare(s,available){
   return [s.region,s.store,s.product,s.total,s.source,...s.steps].map((t,i)=>fit(t,fields[i],available));
 }
 function draw(canvas,lines){
   const c=canvas.getContext('2d');
   c.drawImage(image,0,0,1440,2560);
   if(!lines)return;
   lines.forEach((v,i)=>{
     const f=fields[i], [,x,y,,points,,color,align]=f;
     c.fillStyle=color;c.textAlign=align;c.font=font(f);c.textBaseline='alphabetic';
     const rows=v.split('\n'),leading=points*8/3*1.18;
     rows.forEach((line,n)=>{
       const m=c.measureText(line);
       const baseline=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
       c.fillText(line,x,y+(n-(rows.length-1)/2)*leading+baseline+(i===3?9:0));
     });
   });
 }
 return {ready,prepare,draw};
})();
