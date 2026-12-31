import {stockLimit} from '../utils/catalogue';
import {createContext,useContext,useState,useRef,useEffect} from 'react';
import base from '../../catalogue.json';
const preview = import.meta.glob('../../catalogue.expanded.json', { eager: true, import: 'default' });
const additions = preview['../../catalogue.expanded.json'];
const catalog = additions ? {
 ...base,
 products: [...base.products.map(p=>({...p,subcategory:additions.subcategories[p.id] || p.subcategory})),...additions.products],
} : base;
import {useToast} from './ToastContext';
const key='mrcas:interactive:v1';
const products=new Map(catalog.products.map(p=>[p.id,p]));
const services=['Mehendi','Nail Art','Hair-do','Saree Pre-pleating'].map((name,i)=>({id:String(i+1),name,demo:true}));
const lineKey=({id,selectedColour})=>JSON.stringify([id,selectedColour||'']);
function read(){
 const empty={cart:[],wishlist:[]};
 try{
  const raw=localStorage.getItem(key);
  if(!raw||raw.length>32000)return empty;
  const data=JSON.parse(raw);
  if(!Array.isArray(data.cart)||!Array.isArray(data.wishlist))return empty;
  const wishlist=[...new Set(data.wishlist.filter(id=>products.has(id)))];
  const cart=[];
  for(const line of data.cart){
   const p=products.get(line?.id);
   if(!p || !Number.isSafeInteger(line.qty) || line.qty<1 || line.qty>50)continue;
   const selectedColour=p.colours?.includes(line.selectedColour)?line.selectedColour:'';
   const item={id:p.id,qty:line.qty,selectedColour};
   const used=cart.filter(x=>x.id===p.id).reduce((n,x)=>n+x.qty,0);
   if(used+line.qty<=stockLimit(p) && !cart.some(x=>lineKey(x)===lineKey(item)))cart.push(item);
  }
  return {cart,wishlist};
 }catch{return empty}
}
const Context=createContext(null);
export const useStore=()=>useContext(Context);
export function StoreProvider({children}){
 const [state,setState]=useState(read);
 const current=useRef(state);
 const {showToast}=useToast();
 useEffect(()=>{
  const update=e=>{if(e.key===key||!e.key)setState(current.current=read())};
  window.addEventListener('storage',update);
  return ()=>window.removeEventListener('storage',update);
 },[]);
 function commit(next,message,reset=false){
  setState(current.current=next);
  try{if(reset)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(next))}
  catch{showToast('Storage unavailable. Changes last only on this page.','error');return true}
  if(message)showToast(message);
  return true;
 }
 function setLine(line,qty,move=false,message){
  const s=current.current;
  const other=s.cart.filter(x=>lineKey(x)!==lineKey(line));
  const used=other.filter(x=>x.id===line.id).reduce((n,x)=>n+x.qty,0);
  if(!Number.isSafeInteger(qty)||qty<1||qty>50||used+qty>stockLimit(products.get(line.id))){
   showToast('Choose a quantity within the available stock and 50 per item.','error');
   return false;
  }
  const next={...line,qty};
  const cart=other.length===s.cart.length?[...other,next]:
    s.cart.map(x=>lineKey(x)===lineKey(line)?next:x);
  return commit({cart,wishlist:move?s.wishlist.filter(x=>x!==line.id):s.wishlist},message);
 }
 function addToCart(p,{qty=1,selectedColour}={},move=false){
  if(!Number.isSafeInteger(qty)||qty<1||!products.has(p.id))return false;
  const colour=selectedColour||p.colours?.[0]||'';
  if(colour && !p.colours?.includes(colour))return false;
  const line={id:p.id,selectedColour:colour};
  const existing=current.current.cart.find(x=>lineKey(x)===lineKey(line));
  return setLine(line,(existing?.qty||0)+qty,move,move?'Moved to cart':'Added to cart');
 }
 function updateCartQty(id,qty){
  const line=current.current.cart.find(x=>lineKey(x)===id);
  return line && setLine(line,qty);
 }
 function removeFromCart(id){
  const s=current.current;
  return commit({...s,cart:s.cart.filter(x=>lineKey(x)!==id)});
 }
 const cart=state.cart.map(({id,qty,selectedColour})=>({...products.get(id),selectedColour,cartKey:lineKey({id,selectedColour}),productId:id,qty}));
 const value={...catalog,cart,services,user:null,ready:true,makers:[],reviews:[],blockedDates:[],dataMode:'interactive',
  cartSubtotal:cart.reduce((t,x)=>t+x.qty*x.price,0),cartCount:cart.reduce((t,x)=>t+x.qty,0),
  wishlist:state.wishlist,wishlistCount:state.wishlist.length,
  addToCart,moveToCart:p=>addToCart(p,{},true),updateCartQty,removeFromCart,
  clearCart:()=>commit({...current.current,cart:[]},'Cart cleared'),
  reset:()=>commit({cart:[],wishlist:[]},'Demo data reset',true),
  isWishlisted:id=>state.wishlist.includes(id),
  toggleWishlist(id){
   if(!products.has(id))return false;
   const s=current.current,has=s.wishlist.includes(id);
   return commit({...s,wishlist:has?s.wishlist.filter(x=>x!==id):[...s.wishlist,id]},has?'Removed from wishlist':'Saved to wishlist');
  }};
 return <Context.Provider value={value}>{children}</Context.Provider>
}
