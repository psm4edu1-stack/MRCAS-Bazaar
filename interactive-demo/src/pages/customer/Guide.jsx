import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ShoppingBag,ShoppingCart,Truck,Banknote,MessageCircle,Minus,Send,X} from 'lucide-react';
import {useStore} from '../../context/StoreContext';
import {formatINR} from '../../utils/formatters';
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
export function Guide({items,disabled=false}) {
  const ref=useRef(null);
  const message=items?draft(items,formatINR):'';
  const title=items?'Order via WhatsApp':'How to Order';
  function open(){
    ref.current.scrollTop=0;
    ref.current.showModal();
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
      <p className="guide-notice">Preview only. Ordering and sending are disabled. No payment is due.</p>
      {items?<p className="draft">{message||'Check availability, quantity and selected options.'}</p>:<Steps/>}
      <button type="button" className="guide-continue" onClick={()=>ref.current.close()}>Continue Shopping</button>
    </dialog>
  </>;
}

const greeting="Hi! Welcome to MRCAS Bazaar.\nI'm here to help you find the perfect product or styling service.\nHow can I help you today?";
export function Assistant(){
  const {products}=useStore();
  const [open,setOpen]=useState(false);
  const [history,setHistory]=useState([]);
  const [input,setInput]=useState('');
  const [blocked,setBlocked]=useState(false);
  const trigger=useRef(null),box=useRef(null),log=useRef(null),context=useRef({});
  const {pathname}=useLocation();
  useEffect(()=>{setOpen(false);setInput('');setHistory([]);context.current={}},[pathname]);
  useEffect(()=>{
    function check(){
      const rect=trigger.current?.getBoundingClientRect();
      if(!rect)return;
      // Only hit-test the floating button's footprint, never scan every product.
      setBlocked([8,25,42].some(x=>[8,25,42].some(y=>
        document.elementsFromPoint(rect.left+x,rect.top+y).some(el=>
          !el.closest('.bazaar-assistant') && el.closest('a,button,input,select,textarea,summary')
        )
      )));
    }
    check();
    window.addEventListener('scroll',check,{passive:true});
    window.addEventListener('resize',check);
    return ()=>{window.removeEventListener('scroll',check);window.removeEventListener('resize',check)};
  },[pathname,products]);
  useEffect(()=>{if(open)box.current?.focus()},[open]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[history]);
  function hide(clear){
    if(clear){setHistory([]);context.current={}}
    setInput('');setOpen(false);trigger.current.focus();
  }
  function ask(q){
    if(!q.trim())return;
    const sensitive=/@|\d{6}|password|token|card number|my address|\bpin\b/i.test(q);
    const reply=sensitive?{text:'Please leave out personal, payment and account details.'}:answer(q,products,context.current);
    context.current=reply.context||{};
    setHistory(h=>[...h.slice(-7),{...reply,query:sensitive?'':q}]);setInput('');
  }
  return <div className="bazaar-assistant" onKeyDown={e=>{if(e.key==='Escape'&&open)hide(false)}}>
    <button ref={trigger} type="button" className="assistant-trigger" aria-label="Bazaar Assistant" aria-expanded={open}
      style={{visibility:blocked&&!open?'hidden':'visible'}} onClick={()=>open?hide(false):setOpen(true)}><MessageCircle/></button>
    {open&&<section aria-label="Bazaar Assistant" className="assistant-panel">
      <header><div><strong>Bazaar Assistant</strong><br/>Your personal shopping guide</div>
        <button aria-label="Minimize" onClick={()=>hide(false)}><Minus/></button>
        <button aria-label="Close chat" onClick={()=>hide(true)}><X/></button></header>
      <div ref={log} role="log" className="assistant-log">
        <p>{greeting}</p><small>Rule-based preview. No orders or bookings. Please omit private details.</small>
        {prompts.map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}
        {history.map((m,i)=><div key={i}><strong>{m.query}</strong><p>{m.text}</p>
          {m.path&&<Link to={m.path}>{m.label}</Link>}
          {m.ids?.map(id=>{
            const p=products.find(x=>x.id===id&&listed(x)&&x.stockQty>0&&(!m.context.offers||deal(x)));
            if(!p)return null;
            const image=p.images?.[0];
            return <Link key={id} to={'/product/'+p.slug} className="assistant-item">
              <img alt="" loading="lazy" width="54" height="54" src={image?.thumbnail||image?.url||p.image}/>
              <span>{p.name}<br/><Price item={p}/> · View Product</span></Link>
          })}</div>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();ask(input)}}>
        <input ref={box} aria-label="Ask Bazaar Assistant" placeholder="Ask about products…" autoComplete="off" maxLength={140} value={input} onChange={e=>setInput(e.target.value)}/>
        <button aria-label="Send"><Send size={20}/></button>
      </form>
    </section>}
  </div>
}
