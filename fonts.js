'use strict';
window.ReportFonts=(()=>{
 const family='ReportYaHei';
 let active=[];
 const fail=message=>{throw new Error(message)};
 function register(faces){
   faces.forEach(f=>document.fonts.add(f));
   active.forEach(f=>document.fonts.delete(f));
   active=faces;
   return true;
 }
 function load(source,weight){
   return new FontFace(family,source,{style:'normal',weight:String(weight)}).load();
 }
 // Use only exact local face names. document.fonts.check can succeed with a fallback.
 const exact=Promise.resolve().then(()=>Promise.all([
   load('local("MicrosoftYaHei"),local("Microsoft YaHei"),local("微软雅黑")',400),
   load('local("MicrosoftYaHei-Bold"),local("Microsoft YaHei Bold"),local("微软雅黑 Bold"),local("微软雅黑 粗体")',700)
 ])).then(register).catch(()=>false);

 // Load the two template weights from one locally hosted, OFL-licensed
 // variable font. No store data or character list is sent to a font service.
 const system='"PingFang SC","Noto Sans CJK SC","Microsoft YaHei","Heiti SC",sans-serif';
 const stack=mode=>(mode==='yahei'?'"ReportYaHei",':mode==='noto'?'"ReportNotoSC",':'')+system;
 const ready=exact.then(async ok=>{
   if(ok)return 'yahei';
   try{
     const face=await new FontFace('ReportNotoSC','url("noto-sc.woff2") format("woff2")',{weight:'100 900'}).load();
     document.fonts.add(face);
     return 'noto';
   }catch{return 'system'}
 });

 function parse(buffer,found){
   const view=new DataView(buffer),u16=i=>view.getUint16(i),u32=i=>view.getUint32(i);
   const collection=u32(0)===0x74746366; // ttcf
   const count=collection?u32(8):1;
   if(!count||count>128)throw Error();
   for(let face=0;face<count;face++){
     const base=collection?u32(12+4*face):0;
     if(u32(base)!==0x00010000&&u32(base)!==0x4f54544f)throw Error();
     const n=u16(base+4),header=12+n*16,tables=[];
     if(!n||n>256)throw Error();
     for(let i=base+12;i<base+header;i+=16){
       const start=u32(i+8),size=u32(i+12);
       if(start+size>buffer.byteLength)throw Error();
       tables.push({tag:u32(i),start,size});
     }
     const name=tables.find(t=>t.tag===0x6e616d65),os=tables.find(t=>t.tag===0x4f532f32);
     if(!name||!os||os.size<6)continue;
     const weight=u16(os.start+4);
     if(![400,700].includes(weight)||found.has(weight))continue;
     const names=u16(name.start+2),strings=name.start+u16(name.start+4);
     if(6+12*names>name.size)throw Error();
     let match=false;
     for(let i=name.start+6;i<name.start+6+12*names;i+=12){
       if(![0,3].includes(u16(i))||![1,16].includes(u16(i+6)))continue;
       const len=u16(i+8),at=strings+u16(i+10);
       if(len>128||len%2||at+len>name.start+name.size)continue;
       let s='';
       for(let p=at;p<at+len;p+=2)s+=String.fromCharCode(u16(p));
       if(/^(Microsoft YaHei|微软雅黑|微軟雅黑)$/i.test(s.trim())){match=true;break}
     }
     if(!match)continue;
     // TTC table offsets are relative to the entire file. Build the selected face in memory.
     if(!collection){found.set(weight,buffer);continue}
     const length=tables.reduce((total,t)=>total+Math.ceil(t.size/4)*4,header);
     if(length>64*1024*1024)throw Error();
     const out=new Uint8Array(length),dest=new DataView(out.buffer);
     out.set(new Uint8Array(buffer,base,header));
     let cursor=header,adjust;
     tables.forEach(({tag,start,size},i)=>{
       dest.setUint32(12+i*16+8,cursor);
       out.set(new Uint8Array(buffer,start,size),cursor);
       if(tag===0x68656164&&size>=12){adjust=cursor+8;dest.setUint32(adjust,0)}
       cursor+=Math.ceil(size/4)*4;
     });
     if(!adjust)throw Error();
     let sum=0;
     for(let i=0;i<length;i+=4)sum=(sum+dest.getUint32(i))>>>0;
     dest.setUint32(adjust,0xb1b0afba-sum);
     found.set(weight,out.buffer);
   }
 }
 async function importFiles(fileList){
   if(!window.FontFace||!document.fonts)fail('当前浏览器不支持加载本机字体，请换用新版浏览器。');
   const files=Array.from(fileList||[]),found=new Map();
   if(!files.length||files.length>2)fail('请同时选择微软雅黑常规和粗体，或包含两种字重的一个字体合集。');
   for(const file of files){
     if(!/\.tt[fc]$/i.test(file.name))fail('仅支持 .ttf 或 .ttc 字体文件。');
     if(!file.size||file.size>64*1024*1024)fail('字体文件为空或超过 64 MB，请重新选择。');
     try{parse(await file.arrayBuffer(),found)}
     catch{fail('字体文件读取失败，请检查文件是否完整，格式是否为 TTF 或 TTC。')}
   }
   if(!found.size)fail('未找到微软雅黑常规或粗体，请检查字体名称和字重。');
   if(found.size<2)fail('缺少微软雅黑'+(found.has(400)?'粗体（700）':'常规（400）')+'，请同时选择两种字体文件。');
   await exact;
   try{return register(await Promise.all([400,700].map(w=>load(found.get(w),w))))}
   catch{fail('浏览器无法加载这组字体，请换用完整的微软雅黑 TTF 或 TTC 文件。')}
 }
 return {ready,stack,importFiles};
})();
