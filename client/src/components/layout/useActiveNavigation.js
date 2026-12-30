import { useLayoutEffect, useRef, useState } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

export default function useActiveNavigation() {
  const location = useLocation();
  const headerRef = useRef(null);
  const [activePath,setActive] = useState('/');
  const last = useRef(null);
  useLayoutEffect(()=>{
    const old=history.scrollRestoration;
    history.scrollRestoration='manual';
    return ()=>{history.scrollRestoration=old};
  },[]);

  useLayoutEffect(()=>{
    const header=headerRef.current;
    const sections=[...document.querySelectorAll('main [data-nav-section]')];
    const footer=document.getElementById('contact');
    const {pathname,hash}=location;
    const forceTop = /^\/(login|register|forgot-password|reset-password|cart|checkout|wishlist|account|order-confirmation|product|makers|policies)(\/|$)/.test(pathname);
    const previous=last.current;
    const back=previous?.state?.fromShop===pathname+location.search && previous?.state?.returnY!=null;
    const state=back ? previous.state : location.state;
    const destination=matchPath('/shop/:categorySlug?',pathname) ? '/shop' :
      pathname==='/makers' ? '/about' : pathname;
    const target=hash ? document.getElementById(hash.slice(1)) :
      destination==='/contact' ? footer : sections.find(el=>el.dataset.navSection===destination);
    const returning=last.current;
    last.current=location;
    const height=()=>header.getBoundingClientRect().height;
    const top=()=>forceTop ? 0 : target && destination!=='/' || (target && hash)
      ? Math.max(0,target.getBoundingClientRect().top+scrollY-height()) : 0;
    const measure=()=>{
      document.documentElement.style.setProperty('--nav-height',height()+'px');
      if (!sections.length) return setActive(pathname.startsWith('/product/')?'/shop':pathname);
      const mark=height()+(innerHeight-height())*.24;
      const current=sections.filter(el=>el.getBoundingClientRect().top<=mark).at(-1);
      const contact=footer?.getBoundingClientRect().top<=mark || scrollY+innerHeight>=document.documentElement.scrollHeight-3;
      setActive(contact?'/contact':current?.dataset.navSection || '/');
    };
    let follow=!forceTop && !!target && !state?.filterEdit && state?.returnY==null;
    const stop=()=>{follow=false};
    const behavior=!forceTop && state?.returnY==null && returning && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth':'instant';
    if (forceTop) window.scrollTo({top:0,behavior:'instant'});
    else if (!state?.filterEdit) window.scrollTo({top:state?.returnY ?? top(),behavior});
    let lastTop=top();
    const resize=new ResizeObserver(()=>{
      const next=top();
      if (follow && Math.abs(next-lastTop)>2) window.scrollTo({top:next,behavior:'instant'});
      lastTop=next;
      measure();
    });
    for(const el of [header,...sections,footer]) if(el)resize.observe(el);
    const timer=setTimeout(stop,3500);
    const events=['wheel','touchstart','pointerdown','keydown'];
    events.forEach(type=>window.addEventListener(type,stop,{passive:true}));
    addEventListener('scroll',measure,{passive:true});
    measure();
    return ()=>{
      clearTimeout(timer);
      resize.disconnect();
      removeEventListener('scroll',measure);
      events.forEach(type=>window.removeEventListener(type,stop));
    };
  },[location]);
  return {headerRef,activePath};
}
