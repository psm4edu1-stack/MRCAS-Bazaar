import {createContext,useContext,useState,useRef,useEffect} from 'react';
import catalog from '../../catalogue.json';
import {useToast} from './ToastContext';
const key='mrcas:interactive:v1';
const products=new Map(catalog.products.map(p=>[p.id,p]));
const services=['Mehendi','Nail Art','Hair-do','Saree Pre-pleating'].map((name,i)=>({id:String(i+1),name,demo:true}));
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
   if(!p||!Number.isInteger(line.qty)||line.qty<1||line.qty>p.stockQty||cart.some(x=>x.id===line.id))continue;
   cart.push({id:p.id,qty:line.qty,selectedColour:p.colours?.includes(line.selectedColour)?line.selectedColour:''});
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
 function change(id,qty,move=false,message,selectedColour){
  const p=products.get(id),s=current.current;
  if(!p||!Number.isInteger(qty)||qty<0||qty>p.stockQty){showToast('Quantity exceeds demo stock.','error');return false}
  const cart=s.cart.filter(x=>x.id!==id);
  if(qty)cart.push({id,qty,selectedColour:selectedColour??s.cart.find(x=>x.id===id)?.selectedColour??''});
  return commit({cart,wishlist:move?s.wishlist.filter(x=>x!==id):s.wishlist},message);
 }
 function addToCart(p,{qty=1,selectedColour}={},move=false){
  return change(p.id,(current.current.cart.find(x=>x.id===p.id)?.qty||0)+qty,move,move?'Moved to cart':'Added to cart',p.colours?.includes(selectedColour)?selectedColour:undefined);
 }
 const cart=state.cart.map(({id,qty,selectedColour})=>({...products.get(id),selectedColour,cartKey:id,productId:id,qty}));
 const value={...catalog,cart,services,user:null,ready:true,makers:[],reviews:[],blockedDates:[],dataMode:'interactive',
  cartSubtotal:cart.reduce((t,x)=>t+x.qty*x.price,0),cartCount:cart.reduce((t,x)=>t+x.qty,0),
  wishlist:state.wishlist,wishlistCount:state.wishlist.length,
  addToCart,moveToCart:p=>addToCart(p,{},true),updateCartQty:change,removeFromCart:id=>change(id,0),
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