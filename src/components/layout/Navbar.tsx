'use client';

import { useEffect, useRef, useState } from 'react';
import { menuLinks } from '@/lib/site-content';
import { Arrow } from '../ui/Icons';
import { BrandLogo } from '../ui/BrandLogo';
import styles from './Navigation.module.css';
import { openPlanStay } from '@/lib/plan-stay';
import type { VillaSlug } from '@/lib/availability-rules';

const navbarLinks = [{ label: 'Home', href: '/' }, ...menuLinks];

export function Navbar({ homePath = '', currentPath, light = false, enquiryHref = '#enquire', villa }: { homePath?: string; currentPath?: string; light?: boolean; enquiryHref?: string; villa?: VillaSlug }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sentinel = document.querySelector('#nav-sentinel');
    if (!sentinel) return;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting), { rootMargin: '-105px 0px 0px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  function close() { dialog.current?.close(); setOpen(false); toggle.current?.focus(); }
  const href = (value: string) => value.startsWith('#') ? `${homePath}${value}` : value;
  // enquiryHref stays as the no-JavaScript fallback; with JavaScript the button opens the popup.
  const plan = (event: { preventDefault(): void }) => { event.preventDefault(); openPlanStay({ villa }); };
  return <>
    <header className={`navbar ${styles.header} ${light || scrolled ? 'is-scrolled' : ''}`}>
      <a className="wordmark" href={href('#home')} aria-label="The LIT Stays home"><BrandLogo /></a>
      <nav className="desktop-navigation" aria-label="Main navigation">{navbarLinks.map(link => <a href={href(link.href)} key={link.href} aria-current={link.href === currentPath ? 'page' : undefined}>{link.label}</a>)}</nav>
      <a className="nav-enquire" href={enquiryHref} onClick={plan} aria-haspopup="dialog">Plan your stay <Arrow diagonal /></a>
      <button className="menu-toggle" ref={toggle} aria-label="Open navigation menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => { dialog.current?.showModal(); setOpen(true); }}><span/><span/></button>
    </header>
    <dialog id="mobile-menu" className="mobile-menu" ref={dialog} aria-label="Site navigation" onCancel={close} onClose={() => setOpen(false)}>
      <div className="menu-top"><a className={styles.menuBrand} href={href('#home')} aria-label="The LIT Stays home" onClick={close}><BrandLogo tone="sand" /></a><button autoFocus aria-label="Close navigation menu" onClick={close}>Close <span aria-hidden="true">×</span></button></div>
      <nav aria-label="Mobile navigation">{navbarLinks.map((link, i) => <a href={href(link.href)} key={link.href} aria-current={link.href === currentPath ? 'page' : undefined} onClick={close}><span>{String(i + 1).padStart(2, '0')}</span>{link.label}<Arrow diagonal/></a>)}<a href={enquiryHref} aria-haspopup="dialog" onClick={event => { close(); plan(event); }}><span>{String(navbarLinks.length + 1).padStart(2, '0')}</span>Plan your stay<Arrow diagonal/></a></nav>
      <p className="menu-bottom">Some places stay with you.</p>
    </dialog>
  </>;
}
