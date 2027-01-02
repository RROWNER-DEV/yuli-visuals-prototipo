import {mkdir,copyFile} from 'node:fs/promises';
const out=new URL('./public/training-photos/',import.meta.url);
await mkdir(out,{recursive:true});
for(const name of ['cinta-restaurante-2.jpg','cinta-cocteles-1.jpg','cinta-rosa-blanca-3.jpg']){
 await copyFile(new URL('../assets/photos/'+name,import.meta.url),new URL(name,out));
}
console.log('Three public training photos prepared.');
