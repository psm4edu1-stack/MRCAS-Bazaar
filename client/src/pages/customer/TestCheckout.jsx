import {useRef,useState} from 'react';
import {apiRequest} from '../../services/apiClient';
import {formatINR} from '../../utils/formatters';

let loading;
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://checkout.razorpay.com/v1/checkout.js';
    const fail=()=>{
      clearTimeout(timer);
      script.remove();
      loading=null;
      reject(new Error('Unable to load test checkout.'));
    };
    const timer=setTimeout(fail,15000);
    script.onload=()=>{clearTimeout(timer);if(window.Razorpay)resolve();else fail()};
    script.onerror=fail;
    document.head.appendChild(script);
  });
  return loading;
}
const post=(path,body)=>apiRequest('/payments/'+path,{method:'POST',headers:{'X-MRCAS':'shop'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
export default function TestCheckout({cart,subtotal}){
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [requestId,setId]=useState(()=>crypto.randomUUID());
  const [pending,setPending]=useState(null);
  const [complete,setComplete]=useState(false);
  const amount=Math.round(subtotal*100);
  const valid=cart.length>0 && cart.length<=50 && amount>=100 && amount<=100000000 &&
    cart.every(item=>item.cartKey && Number.isInteger(item.qty) && item.qty>0 && item.qty<=50 && Number(item.price)>0) &&
    cart.reduce((sum,item)=>sum+Math.round(item.price*100)*item.qty,0)===amount;
  function begin(){
    if(lock.current)return false;
    lock.current=true;
    setBusy(true);
    return true;
  }
  function unlock(){
    lock.current=false;
    setBusy(false);
  }
  function showStatus(id,status){
    if(status==='paid'){
      setComplete(true);
      setPending(null);
      setMessage('Test payment confirmed. No real charge or fulfilment.');
    }else if(['cancelled','failed','expired'].includes(status)){
      setPending(null);
      setId(crypto.randomUUID());
      setMessage('Test checkout '+status+'. You can try again.');
    }else{
      setPending(id);
      setMessage(status==='review'?'Test payment needs manual review. Do not pay again.':
        'Test payment not confirmed. Check status before trying again.');
    }
    unlock();
  }
  async function refresh(){
    if(!begin())return;
    try{
      const {orders}=await apiRequest('/payments/history',{signal:AbortSignal.timeout(15000)});
      showStatus(pending,orders.find(o=>o.orderNumber===pending)?.status);
    }catch{showStatus(pending,'unknown')}
  }
  async function start(){
    if(!valid||pending||complete||!begin())return;
    setMessage('Preparing test checkout...');
    let order;
    try{
      order=await post('orders',{requestId,expectedAmount:amount,lines:cart.map(({cartKey:id,qty})=>({id,qty}))});
      if(order.reused||order.status!=='pending'){
        return showStatus(order.id,order.status);
      }
      if(order.amount!==amount || !/^rzp_test_[a-zA-Z0-9]+$/.test(order.key))throw new Error();
      await loadCheckout();
      let settled=false;
      async function finish(outcome,evidence){
        if(settled)return;
        settled=true;
        setMessage('Checking payment status...');
        try{
          const result=await post(order.id+(outcome==='success'?'/verify':'/cancel'),evidence||{});
          showStatus(order.id,result.status);
          if(result.status==='cancelled'&&outcome==='failed')setMessage('Test payment attempt failed. Reservation cancelled.');
        }catch{
          showStatus(order.id,'unknown');
        }
      }
      const checkout=new window.Razorpay({
        key:order.key,amount:order.amount,currency:'INR',order_id:order.providerOrder,
        name:'MRCAS Bazaar',description:'Test checkout only',retry:{enabled:false},
        handler:({razorpay_order_id,razorpay_payment_id,razorpay_signature})=>finish('success',{razorpay_order_id,razorpay_payment_id,razorpay_signature}),
        modal:{ondismiss:()=>finish('cancelled')}
      });
      checkout.on('payment.failed',()=>finish('failed'));
      setMessage('Complete checkout in the Razorpay test window.');
      checkout.open();
    }catch(error){
      if(order?.id){
        showStatus(order.id,'unknown');
        setMessage('Checkout could not open. Check status. Unpaid reservations expire after 15 minutes.');
      }else{
        unlock();
        setMessage(error.status?error.message:'Checkout request interrupted. Retry with the same cart to check the reservation.');
      }
    }
  }
  return <aside className="lg:col-span-5 p-6 border border-sand rounded-xl self-start space-y-4">
    <h2 className="font-semibold text-xl">Test checkout</h2>
    <p>Test product subtotal {formatINR(subtotal)}. Delivery charges are excluded.</p>
    <p>Use only Razorpay test details. No real charge or fulfilment. Stock is held for 15 minutes.</p>
    {complete?<a className="underline" href="/cart">Refresh cart</a>:
      pending?<button type="button" className="market-action" disabled={busy} onClick={refresh}>Check test payment status</button>:
      <button type="button" className="market-action" disabled={busy||!valid} onClick={start}>Pay {formatINR(subtotal)} in test mode</button>}
    {!valid&&!pending&&!complete&&<p>Check item availability, quantities and prices before paying.</p>}
    <p role="status">{message}</p>
  </aside>;
}
