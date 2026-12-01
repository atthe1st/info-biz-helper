/* 구성도 이미지를 브라우저에서 읽고 HWPX용 PNG로 정규화한다. 외부 전송 없음. */
'use strict';
globalThis.GwangjinDiagram=(()=>{
 const maxBytes=10*1024*1024,maxPixels=16000000;
 function validate(value){
  if(value==null)return null;
  if(typeof value!=='object'||value.mime!=='image/png'||typeof value.base64!=='string'||value.base64.length>Math.ceil(maxBytes/3)*4)throw Error('구성도는 10MB 이하의 PNG·JPG 이미지 1장으로 첨부해 주세요.');
  let bytes;try{bytes=Uint8Array.from(atob(value.base64),c=>c.charCodeAt(0));}catch{throw Error('구성도 이미지 데이터를 읽을 수 없습니다. 다시 첨부해 주세요.');}
  if(bytes.length<33||bytes.length>maxBytes||[137,80,78,71,13,10,26,10].some((b,i)=>bytes[i]!==b)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw Error('올바른 PNG 이미지가 아닙니다. 파일을 다시 선택해 주세요.');
  const view=new DataView(bytes.buffer),width=view.getUint32(16),height=view.getUint32(20);
  if(!width||!height||width*height>maxPixels||width>10000||height>10000||width!==value.width||height!==value.height)throw Error('구성도는 1,600만 화소 이하, 가로·세로 각각 10,000px 이하로 첨부해 주세요.');
  return {name:String(value.name||'시스템 구성도').slice(0,150),mime:'image/png',width,height,base64:value.base64};
 }
 async function load(file){
  if(!file||!file.size||file.size>maxBytes)throw Error('PNG·JPG 이미지 1장을 10MB 이하로 첨부해 주세요.');
  const signature=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const png=[137,80,78,71,13,10,26,10].every((b,i)=>signature[i]===b),jpeg=signature[0]===255&&signature[1]===216&&signature[2]===255;
  if(!png&&!jpeg)throw Error('PNG 또는 JPG 이미지 파일을 선택해 주세요. PDF·한글 파일은 첨부할 수 없습니다.');
  let source,objectUrl;
  try{
   if(typeof createImageBitmap==='function')source=await createImageBitmap(file);
   else{objectUrl=URL.createObjectURL(file);source=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('이미지를 열 수 없습니다. 다른 PNG·JPG 파일을 선택해 주세요.'));image.src=objectUrl;});}
   const width=source.width||source.naturalWidth,height=source.height||source.naturalHeight;
   if(!width||!height||width*height>maxPixels||width>10000||height>10000)throw Error('구성도는 1,600만 화소 이하, 가로·세로 각각 10,000px 이하로 첨부해 주세요.');
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const context=canvas.getContext('2d');if(!context)throw Error('이 브라우저에서 구성도를 읽을 수 없습니다. 최신 Edge 또는 Chrome에서 다시 열어 주세요.');
   context.drawImage(source,0,0,width,height);
   return validate({name:file.name,mime:'image/png',width,height,base64:canvas.toDataURL('image/png').split(',')[1]});
  }catch(error){throw Error(error.message||'이미지를 읽지 못했습니다. PNG·JPG 파일을 다시 선택해 주세요.');}
  finally{source?.close?.();if(objectUrl)URL.revokeObjectURL(objectUrl);}
 }
 function appendix(value){
  const d=validate(value);if(!d)return '';
  const ow=d.width*75,oh=d.height*75,scale=Math.min(47060/ow,60000/oh,1),w=Math.max(1,Math.round(ow*scale)),h=Math.max(1,Math.round(oh*scale));
  return `<hp:p id="2147483648" paraPrIDRef="55" styleIDRef="0" pageBreak="1" columnBreak="0" merged="0"><hp:run charPrIDRef="61"><hp:t>[별첨] 시스템 구성도</hp:t></hp:run></hp:p><hp:p id="2147483648" paraPrIDRef="54" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="62"><hp:pic xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" id="1987654321" zOrder="12" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="1987654322" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${ow}" height="${oh}"/><hp:curSz width="${w}" height="${h}"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="${Math.floor(w/2)}" centerY="${Math.floor(h/2)}" rotateimage="1"/><hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="${w/ow}" e2="0" e3="0" e4="0" e5="${h/oh}" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${ow}" y="0"/><hc:pt2 x="${ow}" y="${oh}"/><hc:pt3 x="0" y="${oh}"/></hp:imgRect><hp:imgClip left="0" right="${ow}" top="0" bottom="${oh}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="${ow}" dimheight="${oh}"/><hc:img binaryItemIDRef="systemDiagram" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects/><hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${h}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:shapeComment>시스템 구성도</hp:shapeComment></hp:pic></hp:run></hp:p>`;
 }
 return {load,validate,appendix};
})();
