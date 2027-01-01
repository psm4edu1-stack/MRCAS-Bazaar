import GoogleButton from './GoogleButton';
import {MyReviews} from './Reviews';
import {formatServiceAddress} from '../../../../server/src/shared/serviceAddress.mjs';
import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {useStore} from '../../context/StoreContext';
import {formatINR} from '../../utils/formatters';

function BookingRow({item,refresh}) {
  const {changeBooking}=useStore();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function send(body){
    if(busy)return;
    setBusy(true);
    try {await changeBooking(item.id,body);refresh(body.status?'Booking cancelled.':'Booking updated.')}
    catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  return <details>
    <summary>{item.serviceName} &middot; {item.eventDate} &middot; {item.status}</summary>
    <p>{item.bookingNumber}</p><p>{item.timeSlot} IST &middot; {item.notes}</p>
    {(item.serviceAddress||item.venueAddress) && <p className="wrap-anywhere">Service address: {item.serviceAddress?formatServiceAddress(item.serviceAddress):item.venueAddress}</p>}
    {item.editable && changeBooking && <form className="request-grid" onSubmit={e=>{
      e.preventDefault();send(Object.fromEntries(new FormData(e.currentTarget)));
    }}>
      <label>Preferred date<input className="market-field" name="eventDate" type="date" required
        min={new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})} defaultValue={item.eventDate}/></label>
      <label>Preferred time (IST)<input className="market-field" type="time" name="timeSlot" required defaultValue={item.timeSlot}/></label>
      <label className="wide">Notes<textarea className="market-field" maxLength={1000} name="notes" defaultValue={item.notes}/></label>
      <button disabled={busy} className="market-action">Save changes</button>
      <button disabled={busy} type="button" onClick={()=>{if(window.confirm('Cancel this request?'))send({status:'Cancelled'})}}>Cancel booking</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

function Order({order,refresh}){
  const {cancelOrder}=useStore();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function cancel(){
    if(busy||!order.cancellable||!window.confirm('Cancel this order?'))return;
    setBusy(true);setError('');
    try{await cancelOrder(order.orderNumber);refresh('Order cancelled.')}
    catch(e){setError(e.message||'Could not cancel. Refresh the order status.')}
    finally{setBusy(false)}
  }
  return <article>
    <h3>{order.orderNumber} &middot; {order.orderStatus}</h3>
    <p>{new Date(order.createdAt).toLocaleDateString('en-IN')} &middot; Total payable {formatINR(order.total)}</p>
    {order.paymentStatus&&<p>Cash on delivery · {order.paymentStatus} · Product subtotal {formatINR(order.subtotal??(order.total-order.shippingFee))} · Shipping {formatINR(order.shippingFee)}</p>}
    {order.cancellable&&<button type="button" className="market-action" disabled={busy} onClick={cancel}>Cancel order</button>}
    {error&&<p role="alert">{error}</p>}
    <ul>{order.items.map((line,i)=><li key={i}>{line.qty} &times; {line.name} {line.selectedSize} {line.selectedColour}</li>)}</ul>
  </article>;
}

function Dashboard({user,preview}){
  const {loadHistory,saveProfile,wishlistCount,logout}=useStore();
  const {orderNumber}=useParams();
  const [history,setHistory]=useState(preview?{orders:[],bookings:[],customRequests:[]}:null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const refresh=message=>{setNotice(message);setHistory(null);setError('');setVersion(v=>v+1)};
  useEffect(()=>{
    if(preview)return;
    let active=true;
    loadHistory().then(data=>{if(active)setHistory(data)}).catch(e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  },[loadHistory,preview,version]);
  async function update(e){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      const saved=await saveProfile(Object.fromEntries(new FormData(e.currentTarget)));
      setNotice(saved?'Profile updated.':'Profile was not saved. Check your details and try again.');
    }finally{setBusy(false)}
  }
  const order=history?.orders.find(o=>o.orderNumber===orderNumber);
  return <div className="customer-space">
    <div className="customer-heading"><h1>{orderNumber?'Order details':'My Account'}</h1>
      {!preview && <button className="market-action" onClick={logout}>Log out</button>}</div>
    {preview && <p role="note">Interactive demo &middot; Sample profile only. No sign-in, private records or real transactions.</p>}
    {notice && <p role="status">{notice}</p>}
    {error ? <p role="alert">{error} <button onClick={()=>refresh('')}>Retry</button></p> : !history && <p role="status">Loading records...</p>}
    {orderNumber ? <section>
      {history && (order?<Order order={order} refresh={refresh}/>:<p>Order not found in your account.</p>)}
      <Link to="/account">Back to My Account</Link>
    </section> : <>
      <section><h2>My Profile</h2><p>{user.email}</p>
      {!preview&&user.phone&&<p>Contact number ({user.phoneVerified?'verified':'unverified'}). Changing it does not change your sign-in details.</p>}
      {!preview&&user.googleLinked&&<p>Google linked</p>}
      {!preview&&user.canLinkGoogle&&<details><summary>Link Google for sign-in and password recovery</summary>
        <GoogleButton mode="link"/>
      </details>}
      {preview?<p>{user.name}</p>:<form className="request-grid" onSubmit={update}>
        <label>Full name<input name="name" autoComplete="name" className="market-field" defaultValue={user.name||''} required minLength={2} maxLength={100}/></label>
        <label>Mobile number<input name="phone" autoComplete="tel-national" type="tel" className="market-field" pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" defaultValue={user.phone||''} required/></label>
        <button className="market-action" disabled={busy}>{busy?'Saving...':'Save profile'}</button>
      </form>}</section>
      <section><h2>My Orders</h2>
        {history && !history.orders.length && <p>No orders linked to this account. Opening a draft does not place an order.</p>}
        {history?.orders.map(o=><p key={o.orderNumber}><Link to={'/order-confirmation/'+encodeURIComponent(o.orderNumber)}>{o.orderNumber}</Link> &middot; {o.orderStatus} {o.shippingFee!=null&&<> · Subtotal {formatINR(o.subtotal??(o.total-o.shippingFee))} · Shipping {formatINR(o.shippingFee)}</>} · Total {formatINR(o.total)}</p>)}
      </section>
      {!preview&&<MyReviews/>}
      <section><h2>My Bookings</h2>
        {history && !history.bookings.length && <p>No bookings saved.</p>}
        {history?.bookings.map(b=><BookingRow key={b.id} item={b} refresh={refresh}/>)}
        <Link to="/services">Explore services</Link>
      </section>
      <section><h2>My Wishlist</h2><Link to="/wishlist">Saved products ({wishlistCount})</Link> <Link to="/cart">Cart</Link></section>
    </>}
  </div>;
}

export default function AccountPage({preview=false}){
  const {user}=useStore();
  const profile=preview?{id:'sample',name:'Sample Student',email:'student@example.invalid'}:user;
  return profile?<Dashboard key={profile.id} user={profile} preview={preview}/>:null;
}
