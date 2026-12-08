export const MAX_PHOTOS=4;
export function validPhotos(value){try{const a=JSON.parse(value);return Array.isArray(a)&&a.length<=MAX_PHOTOS&&a.every(x=>typeof x==='string'&&x.length<=220000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x));}catch{return false;}}
