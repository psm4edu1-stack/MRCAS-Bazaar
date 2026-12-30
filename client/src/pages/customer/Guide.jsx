import {createContext,useContext,useEffect,useRef,useMemo,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ShoppingBag,ShoppingCart,Truck,Banknote,MessageCircle,Minus,Send,X} from 'lucide-react';
import {useStore} from '../../context/StoreContext';
import {apiRequest} from '../../services/apiClient';
import {formatINR} from '../../utils/formatters';
import {requestLink} from './codRequest.mjs';
import {PREVIEW} from '../../config/constants';
import {cartSelection,steps,prompts,answer,draft,deal,listed,sellingPrice} from '../../../../shopping.mjs';
import '../../../../shopping.css';

const SelectionContext=createContext(null);

export function CartSelectionProvider({children}) {
  const {cart,user}=useStore();
  const [excluded,setExcluded]=useState(new Set());
  useEffect(()=>setExcluded(new Set()),[user?.id]);
  useEffect(()=>{
    if (!excluded.size) return;
    const current=new Set(cart.map(item=>item.cartKey));
    const kept=new Set([...excluded].filter(key=>current.has(key)));
    if (kept.size!==excluded.size) setExcluded(kept);
  },[cart,excluded]);
  return <SelectionContext.Provider value={{excluded,setExcluded}}>{children}</SelectionContext.Provider>;
}

export function useCartSelection(cart) {
  const {excluded,setExcluded}=useContext(SelectionContext);
  const selection=cartSelection(cart,excluded);
  function toggle(key,checked) {
    setExcluded(previous=>{
      const next=new Set(previous);
      if (checked) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  return {...selection,excluded,toggle,all:checked=>setExcluded(checked?new Set():new Set(selection.eligible))};
}

export function SelectAll({selection, count}) {
  const {eligible,selected,all}=selection;
  const partial=selected.length>0 && selected.length<eligible.size;
  return <div className="cart-selection">
    <label><input type="checkbox" ref={node=>{if(node)node.indeterminate=partial}}
      checked={eligible.size>0&&!partial&&selected.length>0} disabled={!eligible.size}
      onChange={event=>all(event.target.checked)}/> Select All</label>
    <span role="status">{selected.length} of {count} selected</span>
  </div>;
}

export function LineCheck({item,selection}) {
  const available=selection.eligible.has(item.cartKey);
  return <label className="line-check">
    <input type="checkbox" aria-label={['Select',item.name||'unavailable product',item.selectedSize,item.selectedColour].filter(Boolean).join(' ')}
      checked={available&&!selection.excluded.has(item.cartKey)} disabled={!available}
      onChange={event=>selection.toggle(item.cartKey,event.target.checked)}/>
  </label>;
}

export function Price({item}) {
  return <>{deal(item)&&<del>{formatINR(item.originalPrice)}</del>} {formatINR(sellingPrice(item))}
    {deal(item)&&<small> {Math.round((1-item.price/item.originalPrice)*100)}% off</small>}</>;
}
export function Steps(){
  return <ol className="guide-steps">{steps.map(([title,text],i)=>{
    const Icon=[ShoppingBag,ShoppingCart,Truck,Banknote][i];
    return <li key={title}><Icon aria-hidden size={20}/><strong>{i+1}. {title}</strong><p>{text}</p></li>;
  })}</ol>;
}
export function useOrderRequest(message) {
  return useMemo(()=>message && globalThis.crypto?.randomUUID
    ? 'COD request (not confirmed) — Reference: '+crypto.randomUUID()+'\n'+message
    : '',[message]);
}

export function Guide({items,disabled=false,request}) {
  const {settings}=useStore();
  const ref=useRef(null);
  const [copied,setCopied]=useState(false);
  const fallback=useOrderRequest(items&&!request?draft(items,formatINR):'');
  const message=request||fallback;
  const title=items?'Order via WhatsApp':'How to Order';
  const waUrl=requestLink(settings,message,PREVIEW||disabled||!items);
  function open(){
    setCopied(false);
    ref.current.scrollTop=0;
    ref.current.showModal();
  }
  async function copyDraft(){
    if(!message)return;
    try{
      await navigator.clipboard.writeText(message);
      setCopied(true);
    }catch{
      setCopied(false);
    }
  }
  return <>
    <button type="button" className={items?'wa-preview':'order-help'} disabled={disabled} aria-haspopup="dialog" onClick={open}>
      {items&&<MessageCircle size={18} aria-hidden/>}{title}
    </button>
    <dialog ref={ref} aria-label={title} className="guide-dialog">
      <div className="guide-heading">
        <h2>{items&&<MessageCircle aria-hidden size={24}/>}{title}</h2>
        <button type="button" aria-label="Close" onClick={()=>ref.current.close()}><X/></button>
      </div>
      <p className="guide-notice">Cash on Delivery only. Opening WhatsApp does not place an order or reserve stock — our team confirms availability before recording it.</p>
      {items?<>
        <p className="draft">{message||'Check availability, quantity and selected options.'}</p>
        <div className="flex flex-wrap gap-3">
          {waUrl && waUrl.length<=2000 && <a className="button primary" href={waUrl} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>}
          {message && <button type="button" className="button secondary" onClick={copyDraft}>{copied?'Message copied!':'Copy order message'}</button>}
        </div>
        {!waUrl && <p className="text-sm">College-approved WhatsApp number is not configured yet. Copy this message once available.</p>}
      </>:<Steps/>}
      <button type="button" className="guide-continue" onClick={()=>ref.current.close()}>Continue Shopping</button>
    </dialog>
  </>;
}

const greeting="Hi! Welcome to MRCAS Bazaar.\nI'm Bazaar Assistant — ask me about products, gifts under ₹199, jewellery, Cash on Delivery, WhatsApp ordering, or styling services (English / தமிழ்).";
const defaultPrompts=[
  'What products are available?',
  'Show me gifts under ₹199',
  'Recommend handmade jewellery',
  'How do I place a COD order?',
  'How do I order through WhatsApp?',
  'What services are available?',
  'How do I book Mehendi?',
  'How do I contact customer support?',
  '₹199க்கு கீழ் பரிசுகள் காட்டு',
];
export function Assistant(){
  const [open,setOpen]=useState(false);
  const [history,setHistory]=useState([]);
  const [input,setInput]=useState('');
  const [busy,setBusy]=useState(false);
  const [modeInfo,setModeInfo]=useState({mode:'checking',provider:'none'});
  const [blocked,setBlocked]=useState(false);
  const trigger=useRef(null),box=useRef(null),log=useRef(null);
  const {pathname}=useLocation();
  useEffect(()=>{setOpen(false);setInput('');setHistory([])},[pathname]);
  useEffect(()=>{
    if(!open || modeInfo.mode!=='checking')return;
    apiRequest('/assistant/status')
      .then(res=>setModeInfo({mode:res.mode||'faq_fallback',provider:res.provider||'none'}))
      .catch(()=>setModeInfo({mode:'faq_fallback',provider:'none'}));
  },[open,modeInfo.mode]);
  useEffect(()=>{
    function check(){
      // On short screens, let the trigger scroll into view below the hero text.
      const hero=document.querySelector('#home.hero');
      if(trigger.current){
        const bottom=hero && innerWidth<=980 ? hero.getBoundingClientRect().bottom : 0;
        trigger.current.parentElement.style.bottom=bottom>innerHeight-60
          ? Math.max(18,innerHeight-bottom+18)+'px' : '';
      }
      const rect=trigger.current?.getBoundingClientRect();
      if(!rect)return;
      setBlocked([8,25,42].some(x=>[8,25,42].some(y=>
        document.elementsFromPoint(rect.left+x,rect.top+y).some(el=>
          !el.closest('.bazaar-assistant') && el.closest('a,button,input,select,textarea,summary,.hero-copy')
        )
      )));
    }
    check();
    window.addEventListener('scroll',check,{passive:true});
    window.addEventListener('resize',check);
    return ()=>{window.removeEventListener('scroll',check);window.removeEventListener('resize',check)};
  },[pathname]);
  useEffect(()=>{if(open)box.current?.focus()},[open]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[history,busy]);
  function hide(clear){
    if(clear){setHistory([])}
    setInput('');setOpen(false);trigger.current.focus();
  }
  async function ask(q){
    const text=q.trim();
    if(!text||busy)return;
    setBusy(true);
    setInput('');
    const prior=history.slice(-6).flatMap(m=>[
      ...(m.query?[{role:'user',text:m.query.slice(0,400)}]:[]),
      {role:'assistant',text:String(m.text||'').slice(0,400)},
    ]).slice(-6);
    try{
      const res=await apiRequest('/assistant/chat',{
        method:'POST',
        body:JSON.stringify({message:text,history:prior}),
        signal:AbortSignal.timeout(25000),
      });
      setModeInfo({mode:res.mode==='ai'?'ai':'faq_fallback',provider:res.provider||'none'});
      setHistory(h=>[...h.slice(-7),{
        query:res.mode==='guard'?'':text,
        text:res.reply||'No response received.',
        products:Array.isArray(res.matchedProducts)?res.matchedProducts:[],
        links:Array.isArray(res.links)?res.links:[],
        notice:res.notice||'',
      }]);
    }catch(err){
      setHistory(h=>[...h.slice(-7),{
        query:text,
        text:err.status===429?'Too many questions. Please wait a few minutes.':'Assistant is temporarily unavailable. Please browse /shop or /contact.',
        products:[],
        links:[{label:'Browse Shop',path:'/shop'},{label:'Contact',path:'/contact'}],
      }]);
    }finally{setBusy(false)}
  }
  const badge=modeInfo.mode==='ai'
    ? `AI (${modeInfo.provider})`
    : modeInfo.mode==='checking' ? 'Connecting…' : 'FAQ fallback (AI key not set)';
  return <div className="bazaar-assistant" onKeyDown={e=>{if(e.key==='Escape'&&open)hide(false)}}>
    <button ref={trigger} type="button" className="assistant-trigger" aria-label="Bazaar Assistant" aria-expanded={open}
      style={{visibility:blocked&&!open?'hidden':'visible'}} onClick={()=>open?hide(false):setOpen(true)}><MessageCircle/></button>
    {open&&<section aria-label="Bazaar Assistant" className="assistant-panel">
      <header><div><strong>Bazaar Assistant</strong><br/><small>{badge}</small></div>
        <button aria-label="Minimize" onClick={()=>hide(false)}><Minus/></button>
        <button aria-label="Close chat" onClick={()=>hide(true)}><X/></button></header>
      <div ref={log} role="log" className="assistant-log">
        <p>{greeting}</p>
        <small>Cash on Delivery only. Do not share passwords, OTPs, or personal details.</small>
        <div className="flex flex-wrap gap-1.5 my-2">
          {defaultPrompts.map(q=><button type="button" key={q} disabled={busy} onClick={()=>ask(q)}>{q}</button>)}
        </div>
        {history.map((m,i)=><div key={i}>
          {m.query && <strong>{m.query}</strong>}
          <p>{m.text}</p>
          {m.notice && <small>{m.notice}</small>}
          {m.links?.map(link=><Link key={link.path+link.label} to={link.path} className="mr-3 underline">{link.label}</Link>)}
          {m.products?.map(p=><Link key={p.id||p.slug} to={'/product/'+p.slug} className="assistant-item">
            {p.image && <img alt="" loading="lazy" width="54" height="54" src={p.image}/>}
            <span>{p.name}<br/>{formatINR(p.price)} · {p.stockQty>0?`${p.stockQty} in stock`:'Out of stock'} · View</span></Link>)}
        </div>)}
        {busy && <p role="status">Thinking…</p>}
      </div>
      <form onSubmit={e=>{e.preventDefault();ask(input)}}>
        <input ref={box} aria-label="Ask Bazaar Assistant" placeholder="Ask about products, COD, or Tamil…" autoComplete="off" maxLength={400} value={input} disabled={busy} onChange={e=>setInput(e.target.value)}/>
        <button aria-label="Send" disabled={busy}><Send size={20}/></button>
      </form>
    </section>}
  </div>
}
