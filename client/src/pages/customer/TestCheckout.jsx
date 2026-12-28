import {useState} from 'react';
import {Link} from 'react-router-dom';
import {apiRequest} from '../../services/apiClient';
import {formatINR} from '../../utils/formatters';

let loading;
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://checkout.razorpay.com/v1/checkout.js';
    script.onload=resolve;
    script.onerror=()=>{loading=null;reject(new Error('Unable to load secure checkout. Please try again.'));};
    document.head.appendChild(script);
  });
  return loading;
}
const post=(path,body)=>apiRequest('/payments/'+path,{method:'POST',headers:{'X-MRCAS':'shop'},body:JSON.stringify(body)});
export default function TestCheckout({cart,subtotal}){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [requestId,setId]=useState(()=>crypto.randomUUID());
  async function start(){
    if(busy)return;
    setBusy(true);
    setMessage('Preparing test checkout...');
    let order;
    try{
      await loadCheckout();
      order=await post('orders',{requestId,expectedAmount:Math.round(subtotal*100),lines:cart.map(({cartKey:id,qty})=>({id,qty}))});
      if(order.status!=='pending'){
        setMessage('Test order '+order.status+'. Please review your order history.');
        setBusy(false);
        setId(crypto.randomUUID());
        return;
      }
      let settled=false;
      async function finish(outcome,evidence){
        if(settled)return;
        settled=true;
        setMessage('Checking payment status...');
        try{
          const result=await post(order.id+(outcome==='success'?'/verify':'/cancel'),evidence||{});
          if(result.status==='paid'){
            window.location.assign('/order-confirmation/'+order.id);
            return;
          }
          setMessage(result.status==='cancelled'?
            (outcome==='failed'?'Payment failed. You can try again.':'Test checkout cancelled.'):
            'Test order '+result.status+'. Check My Orders before retrying.');
          if(['cancelled','expired','failed'].includes(result.status))setId(crypto.randomUUID());
        }catch{
          setMessage('Payment status uncertain. Check My Orders before retrying.');
        }
        setBusy(false);
      }
      const checkout=new window.Razorpay({
        key:order.key,amount:order.amount,currency:'INR',order_id:order.providerOrder,
        name:'MRCAS Bazaar',description:'Test checkout only',retry:{enabled:false},
        handler:({razorpay_order_id,razorpay_payment_id,razorpay_signature})=>finish('success',{razorpay_order_id,razorpay_payment_id,razorpay_signature}),
        modal:{ondismiss:()=>finish('cancelled')}
      });
      checkout.on('payment.failed',()=>finish('failed'));
      checkout.open();
      setMessage('Complete checkout in the Razorpay test window.');
    }catch(error){
      setBusy(false);
      setMessage(order?'Checkout unavailable. Reservations expire after 15 minutes.':error.message);
    }
  }
  return <aside className="lg:col-span-5 p-6 border border-sand rounded-xl self-start space-y-4">
    <h2 className="font-semibold text-xl">Test checkout</h2>
    <p>Total {formatINR(subtotal)} for campus pickup.</p>
    <p>Use only Razorpay test details. No real charge or fulfilment. Stock is held for 15 minutes.</p>
    <button type="button" className="market-action" disabled={busy||!subtotal} onClick={start}>Pay {formatINR(subtotal)} in test mode</button>
    <p role="status">{message}</p>
    <Link className="underline" to="/account">My Orders</Link>
  </aside>;
}
