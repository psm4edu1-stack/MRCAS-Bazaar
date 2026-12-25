import { useEffect, useState } from 'react';
import { API_URL } from '../config/roles';
import { getStoredToken } from '../services/apiClient';

export function submitProduct(path,method,fields,photos,onProgress) {
  const body = new FormData();
  body.append('product',JSON.stringify({ ...fields,images:photos?.map(({url,alt}) => ({url,alt})) }));
  photos?.forEach(photo => { if (photo.file) body.append('photos',photo.file); });
  return new Promise((resolve,reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method,API_URL+'/admin/products'+path);
    xhr.setRequestHeader('Authorization','Bearer '+getStoredToken());
    xhr.responseType = 'json';
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(100*e.loaded/e.total)); };
    xhr.onerror = () => reject(new Error('Upload interrupted. Check the catalogue before retrying.'));
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 && xhr.response?.product
      ? resolve(xhr.response.product) : reject(new Error(xhr.response?.message || 'Unable to save product.'));
    xhr.send(body);
  });
}

function Preview({photo}) {
  const [src,setSrc] = useState(photo.thumbnail || photo.url);
  useEffect(() => {
    if (!photo.file) return;
    const url = URL.createObjectURL(photo.file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  },[photo.file]);
  return <img src={src} alt={photo.alt} className="size-16 rounded-lg object-contain bg-white" />;
}

export default function ProductPhotos({photos,setPhotos,maxBytes,requiredForPublish=false}) {
  const [error,setError] = useState('');
  function add(e) {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (files.length + photos.length > 5) return setError('Choose up to five photos total.');
    if (files.some(f => !/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > maxBytes))
      return setError('Check the file types and sizes.');
    setError('');
    setPhotos([...photos,...files.map(file => ({ file, key:crypto.randomUUID(), alt:'' }))]);
  }
  function move(i,to) {
    const next = photos.slice();
    next.splice(to,0,...next.splice(i,1));
    setPhotos(next);
  }
  return <fieldset className="sm:col-span-2 rounded-xl bg-ivory p-4 space-y-3 min-w-0">
    <legend className="font-semibold text-midnight">Product Photographs{requiredForPublish && ' *'}</legend>
    <p className="text-xs">1–5 JPEG, PNG or WebP files · up to {maxBytes/1048576} MB each. First photo is primary.</p>
    <input aria-label="Upload photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length>=5}
      onChange={add} className="w-full cursor-pointer file:cursor-pointer file:border file:border-gold file:bg-white file:rounded-lg file:px-3 file:py-2 file:mr-2" />
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {photos.map((photo,i) => <div key={photo.key || photo.url} className="flex gap-3">
      <Preview photo={photo}/>
      <div className="min-w-0 grow">
        <input required minLength={3} maxLength={240} className="bg-white w-full border rounded-lg p-2"
          aria-label={'Photo '+(i+1)+' alt text'} placeholder="Describe this photo" value={photo.alt}
          onChange={e => setPhotos(photos.map((x,j) => i===j ? {...x,alt:e.target.value} : x))}/>
        <div className="flex flex-wrap gap-3 text-xs mt-2 [&_button]:underline">
          {!i ? <strong>Primary</strong> : <><button type="button" onClick={()=>move(i,0)}>Make primary</button>
            <button type="button" onClick={()=>move(i,i-1)}>Earlier</button></>}
          {i<photos.length-1 && <button type="button" onClick={()=>move(i,i+1)}>Later</button>}
          <button type="button" onClick={()=>setPhotos(photos.filter(x => x!==photo))}>Remove</button>
        </div>
      </div>
    </div>)}
  </fieldset>;
}
