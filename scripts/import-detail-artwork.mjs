import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
const root='D:/công việc/Lich van nien';
const sharp=createRequire(path.join(root,'package.json'))('sharp');
const chapter=Number(process.argv[2]), source=process.argv[3];
if (!Number.isInteger(chapter)||chapter<1||chapter>81||!source) throw new Error('Invalid chapter/source');
const id='tao-'+String(chapter).padStart(2,'0');
const original='art-originals/tao-details/'+id+'.png', image='assets/tao-details/'+id+'.webp';
await fs.mkdir(path.dirname(path.join(root,original)),{recursive:true});
await fs.mkdir(path.dirname(path.join(root,image)),{recursive:true});
await fs.copyFile(source,path.join(root,original));
let quality=46,data;
for (const q of [46,42,38]) {
 quality=q;
 data=await sharp(path.join(root,original)).resize({width:640,height:960,fit:'inside',withoutEnlargement:true}).webp({quality:q,effort:6,smartSubsample:true}).toBuffer();
 if(data.length<=150000) break;
}
await fs.writeFile(path.join(root,image),data);
const meta=await sharp(data).metadata();
const record={chapter,original,image,width:meta.width,height:meta.height,bytes:data.length,quality,sha256:crypto.createHash('sha256').update(data).digest('hex'),format:'webp',tool:'built-in image_gen'};
await fs.writeFile(path.join(root,'art-originals/tao-details/'+id+'.json'),JSON.stringify(record,null,2)+'\n');
console.log(JSON.stringify(record));
