import { menuLinks, site } from '@/lib/site-content';
import { BrandLogo } from '../ui/BrandLogo';
import styles from './Navigation.module.css';

// Same number as the WhatsApp button: 918655750771 → +91 86557 50771.
const phone = site.whatsappChat.replace(/^(\d{2})(\d{5})(\d{5})$/, '+$1 $2 $3');

export function Footer({ homePath = '', datesHref = '#enquire', datesLabel = 'Plan your stay' }: { homePath?: string; datesHref?: string; datesLabel?: string }) {
  const href = (value: string) => value.startsWith('#') ? `${homePath}${value}` : value;
  return <footer className={`footer section-padding ${styles.footer}`}>
    <div className="footer-main">
      <div className="footer-brand">
        <a href={href('#home')} className="wordmark footer-wordmark" aria-label="The LIT Stays home"><BrandLogo tone="sand" /></a>
        <address className="footer-address">Green Pearl Estate<br/>Virar East, Maharashtra<br/><a className="footer-phone" href={`tel:+${site.whatsappChat}`}>{phone}</a></address>
      </div>
      <nav aria-label="Footer navigation">{menuLinks.map(item => <a key={item.href} href={href(item.href)}>{item.label}</a>)}<a href={datesHref} target={datesHref.startsWith('http') ? '_blank' : undefined} rel={datesHref.startsWith('http') ? 'noopener noreferrer' : undefined}>{datesLabel}</a></nav>
    </div>
    <div className="footer-bottom"><p className="footer-copyright">Copyright {new Date().getFullYear()}<br/>All rights reserved</p></div>
  </footer>;
}
