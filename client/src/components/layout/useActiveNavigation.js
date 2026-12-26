import { useLayoutEffect, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';

function routeFor({ pathname, hash }) {
  if (pathname === '/' && hash === '#contact') return '/contact';
  if (matchPath('/makers', pathname)) return '/about';
  if (matchPath('/shop/:categorySlug?', pathname) || matchPath('/product/:slug', pathname)) return '/shop';
  return pathname.replace(/\/$/, '') || '/';
}

export default function useActiveNavigation() {
  const [visible, setVisible] = useState(null);
  const headerRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { dataMode } = useStore();
  const catalogueReady = dataMode !== 'connecting';
  const previous = useRef(null);
  const scrollTarget = useRef(null);

  useLayoutEffect(() => {
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = restoration; };
  }, []);

  useLayoutEffect(() => {
    const { pathname, hash } = location;
    const shop = document.getElementById('categories-title');
    // The initial catalogue changes the height above deep links. Anchor once
    // those sections are populated rather than briefly observing the wrong one.
    if (shop && !catalogueReady) return;
    const last = previous.current;
    previous.current = location;
    const fromScroll = scrollTarget.current === pathname;
    scrollTarget.current = null;
    const header = headerRef.current;
    const inShop = Boolean(matchPath('/shop/:categorySlug?', pathname));
    const destination = inShop ? shop :
      pathname === '/services' ? document.getElementById('creative-services') :
        pathname === '/about' ? document.getElementById('store-about') : null;

    setVisible(null);
    if (pathname === '/contact' || hash === '#contact') {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'instant' });
    } else if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target && header) {
        window.scrollTo({
          top: window.scrollY + target.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      }
    }
    // Keep filter edits and passive scrolling from snapping the document back.
    const samePage = last?.pathname === pathname && !last.hash;
    const keepPosition = samePage && (inShop ? location.state?.filterEdit : pathname !== '/');
    let travelling = false;
    if (!hash && pathname !== '/contact' && !fromScroll && !keepPosition) {
      const top = destination && header
        ? window.scrollY + destination.getBoundingClientRect().top - header.getBoundingClientRect().bottom
        : 0;
      travelling = pathname === '/shop' && last?.pathname === '/' && !last.hash && !location.search
        && Math.abs(window.scrollY - top) > 1 && 'onscrollend' in window
        && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
      window.scrollTo({ top, behavior: travelling ? 'smooth' : 'instant' });
    }
    if (!shop || !header) return;

    // Observe a narrow reading band, rather than selecting whichever section
    // happened to send the last intersection event.
    let sections;
    const footer = document.getElementById('contact');
    let observer;
    let footerObserver;
    let line;
    const sync = () => {
      if (travelling || scrollTarget.current) return;
      const atFooter = footer && footer.getBoundingClientRect().top <= Math.max(line, window.innerHeight - footer.offsetHeight * .8);
      const current = sections.findLast(el => el.getBoundingClientRect().top <= line);
      const path = atFooter ? '/contact' : current?.dataset.navSection;
      if (!path) return;
      setVisible({ location, path });

      // Preserve the Home/Shop handoff and let deep links hand back to the
      // collection when scrolling up, without unmounting the document.
      if (pathname === '/' && !hash && path === '/shop') scrollTarget.current = '/shop';
      if (pathname === '/services' && path === '/shop') scrollTarget.current = '/shop';
      if ((inShop || pathname === '/services' || pathname === '/about') && path === '/') scrollTarget.current = '/';
      if (scrollTarget.current) navigate(scrollTarget.current, { replace: true });
    };
    const observe = () => {
      observer?.disconnect();
      footerObserver?.disconnect();
      sections = [...document.querySelectorAll('main [data-nav-section]')];
      const height = window.innerHeight;
      line = Math.round(header.offsetHeight + (height - header.offsetHeight) * .25);
      observer = new IntersectionObserver((_, source) => {
        if (source === observer) sync();
      }, { rootMargin: `-${line - 1}px 0px -${height - line - 1}px 0px`, threshold: 0 });
      sections.forEach(el => observer.observe(el));
      if (footer) {
        observer.observe(footer);
        footerObserver = new IntersectionObserver((_, source) => {
          if (source === footerObserver) sync();
        }, { threshold: .8 });
        footerObserver.observe(footer);
      }
    };
    const finishTravel = () => {
      travelling = false;
      sync();
    };
    if (travelling) window.addEventListener('scrollend', finishTravel, { once: true });
    const resize = new ResizeObserver(observe);
    resize.observe(header);
    const changes = new MutationObserver(observe);
    const previews = document.querySelector('.store-home');
    if (previews) changes.observe(previews, { childList: true });
    window.addEventListener('resize', observe);
    return () => {
      changes.disconnect();
      resize.disconnect();
      observer?.disconnect();
      footerObserver?.disconnect();
      observer = footerObserver = null;
      window.removeEventListener('resize', observe);
      window.removeEventListener('scrollend', finishTravel);
    };
  }, [location, navigate, catalogueReady]);

  return { headerRef, activePath: visible?.location === location ? visible.path : routeFor(location) };
}
