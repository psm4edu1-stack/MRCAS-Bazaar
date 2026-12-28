import {useEffect,useState} from 'react';
import {API_URL,PREVIEW} from '../../config/constants';

const path=reference=>API_URL+'/photos/'+encodeURIComponent(reference);
const failure='Unable to save the photo. Open My Custom Requests to try again.';

export async function photosEnabled(){
  if(PREVIEW)return false;
  try{
    const response=await fetch(path('enabled'),{credentials:'include',cache:'no-store'});
    return response.ok && (await response.json()).enabled===true;
  }catch{return false}
}

export function uploadPhoto(reference,file,onProgress){
  return new Promise((resolve,reject)=>{
    if(PREVIEW)return reject(Error(failure));
    const body=new FormData();
    body.append('photo',file,'reference');
    const request=new XMLHttpRequest();
    request.open('POST',path(reference));
    request.withCredentials=true;
    request.timeout=90000;
    request.responseType='json';
    request.setRequestHeader('X-MRCAS','shop');
    request.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded*100/e.total))};
    request.onload=()=>request.status===201 && request.response?.saved?resolve():
      reject(Error(request.status===400?request.response?.message||failure:failure));
    request.onerror=request.onabort=request.ontimeout=()=>reject(Error(failure));
    request.send(body);
  });
}

function Preview({photo}){
  const [url,setUrl]=useState('');
  useEffect(()=>{
    const src=URL.createObjectURL(photo);
    setUrl(src);
    return ()=>URL.revokeObjectURL(src);
  },[photo]);
  return <img alt="Design reference" src={url} className="max-w-full max-h-64 object-contain"/>;
}

export default function ReferencePhoto({file,onFile,review=false,busy=false}){
  const [error,setError]=useState('');
  return <div className="wide">
    {!review && <label>{file?'Replace':'Optional'} reference photograph (JPEG, PNG or WebP, up to 5 MB)
      <input type="file" className="market-field" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{
        const selected=e.target.files?.[0];
        e.target.value='';
        if(!selected)return;
        if(!['image/jpeg','image/png','image/webp'].includes(selected.type) || !selected.size || selected.size>5*1024*1024)
          return setError('Choose a JPEG, PNG or WebP image up to 5 MB.');
        setError('');onFile(selected);
      }}/>
    </label>}
    {error && <p role="alert">{error}</p>}
    {file && <Preview photo={file}/>}
    {!review && file && <button type="button" disabled={busy} onClick={()=>{setError('');onFile(null)}}>Remove selection</button>}
  </div>;
}

export function SavedPhoto({reference}){
  const [saved,setSaved]=useState(null);
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [open,setOpen]=useState(false);
  const [progress,setProgress]=useState(null);
  const [message,setMessage]=useState('');
  async function perform(operation){
    setBusy(true);setMessage('');
    try{
      if(operation==='upload'){
        setProgress(0);
        await uploadPhoto(reference,file,setProgress);
        setFile(null);
      }
      const response=await fetch(path(reference),{credentials:'include',cache:'no-store',
        ...(operation==='remove'?{method:'DELETE',headers:{'X-MRCAS':'shop','Content-Type':'application/json'},body:'{}'}:{})});
      if(response.status===404 || response.status===204){
        setSaved(null);setMessage(response.status===204?'Photo removed.':'No photograph attached.');
      }else if(response.ok && response.headers.get('content-type')==='image/webp'){
        setSaved(await response.blob());
        if(operation==='upload')setMessage('Photo saved.');
      }else throw Error('Private photograph access unavailable.');
      setOpen(true);
    }catch(error){setMessage(error.message)}
    finally{setProgress(null);setBusy(false)}
  }
  return <div>
    {!open?<button type="button" disabled={busy} onClick={()=>perform('view')}>View or add reference photograph</button>:
      <>
        {saved && <><Preview photo={saved}/><button type="button" disabled={busy} onClick={()=>perform('remove')}>Delete saved photo</button></>}
        <ReferencePhoto file={file} onFile={setFile} busy={busy}/>
        {file && <button type="button" disabled={busy} onClick={()=>perform('upload')}>{saved?'Replace saved photo':'Upload photo'}</button>}
        <button type="button" disabled={busy} onClick={()=>{setSaved(null);setFile(null);setOpen(false);setMessage('')}}>Close</button>
      </>}
    {progress!==null && <progress aria-label="Photo upload" value={progress} max={100}/>}
    {message && <p role="status">{message}</p>}
  </div>;
}
