'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { site } from '@/lib/site-content';
import { isVillaSlug, type VillaSlug } from '@/lib/availability-rules';
import { villaOption, villaOptions } from '@/lib/villa-options';
import { planStayEvent, type PlanStayDetail } from '@/lib/plan-stay';
import { sendEnquiry } from '@/lib/enquiry-client';
import { DatePickerField, shortDate } from '../availability/DatePickerField';
import { Arrow } from '../ui/Icons';

type Phase = 'form' | 'sent' | 'fallback';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[\d\s().-]{7,22}$/;

// "Plan your stay" popup: shows the villa, dates and guests already chosen (editable),
// asks for name and email/phone, and emails the enquiry. Opened with openPlanStay().
export function PlanStayDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const [villa, setVilla] = useState<VillaSlug | ''>('');
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  const [guests, setGuests] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [summary, setSummary] = useState('');
  const capacity = villaOption(villa)?.capacity ?? Math.max(...villaOptions.map(option => option.capacity));

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<PlanStayDetail>).detail ?? {};
      opener.current = document.activeElement;
      setVilla(detail.villa && isVillaSlug(detail.villa) ? detail.villa : '');
      setDates({ checkIn: detail.checkIn ?? '', checkOut: detail.checkOut ?? '' });
      setGuests(detail.guests ?? '');
      setPhase('form'); setError(''); setSending(false);
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    window.addEventListener(planStayEvent, onOpen);
    return () => window.removeEventListener(planStayEvent, onOpen);
  }, []);

  function close() {
    dialog.current?.close();
    (opener.current as HTMLElement | null)?.focus?.();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const contact = String(form.get('contact') || '').trim();
    const message = String(form.get('message') || '').trim();
    setError('');
    if (!isVillaSlug(villa)) { setError('Please choose a villa.'); return; }
    if (!dates.checkIn || !dates.checkOut) { setError('Please choose your check-in and check-out dates.'); return; }
    if (!Number.isInteger(Number(guests)) || Number(guests) < 1) { setError('Please choose the number of guests.'); return; }
    if (Number(guests) > capacity) { setError(`${villaOption(villa)?.name} accommodates up to ${capacity} guests.`); return; }
    if (!name) { setError('Please tell us your name.'); return; }
    if (!emailPattern.test(contact) && !phonePattern.test(contact)) { setError('Please enter a valid email address or phone number.'); return; }
    const villaName = villaOption(villa)?.name ?? '';
    setSummary(`Hello The LIT Stays, I’d love to enquire about ${villaName}.\n\nName: ${name}\nContact: ${contact}\nCheck-in: ${shortDate(dates.checkIn)}\nCheck-out: ${shortDate(dates.checkOut)}\nGuests: ${guests}${message ? `\n\n${message}` : ''}`);
    setSending(true);
    const result = await sendEnquiry({ name, contact, villa, checkIn: dates.checkIn, checkOut: dates.checkOut, guests, budget: '', food: '', message, website: String(form.get('website') || '') });
    setSending(false);
    if (result.status === 'sent') setPhase('sent');
    else if (result.status === 'rejected') setError(result.message);
    else setPhase('fallback');
  }

  const villaName = villaOption(villa)?.name;
  return <dialog className="plan-dialog" ref={dialog} aria-labelledby="plan-heading" onCancel={event => { event.preventDefault(); close(); }}>
    <button type="button" className="dialog-close" onClick={close} aria-label="Close">×</button>
    {phase === 'sent' ? <div className="plan-done" role="status">
      <h2 id="plan-heading">Thank you.</h2>
      <p>Your enquiry for {villaName}, {shortDate(dates.checkIn)} to {shortDate(dates.checkOut)}, has been sent. We’ll get back to you soon with availability and pricing.</p>
      <button type="button" className="button button-green" onClick={close}>Close <Arrow diagonal/></button>
    </div> : phase === 'fallback' ? <div className="plan-done">
      <h2 id="plan-heading">Almost there.</h2>
      <p>We couldn’t send your enquiry automatically. Copy the message below and send it to us on Instagram.</p>
      <label htmlFor="plan-fallback" className="sr-only">Your enquiry message</label>
      <textarea id="plan-fallback" value={summary} readOnly rows={8}/>
      <div className="enquiry-dialog-actions">
        <button type="button" className="button button-green" onClick={() => { void navigator.clipboard?.writeText(summary).catch(() => {}); }}>Copy enquiry</button>
        <a className="text-link dark-link" href={site.instagramMessage} target="_blank" rel="noopener noreferrer">Continue on Instagram <Arrow diagonal/></a>
      </div>
    </div> : <>
      <h2 id="plan-heading">Plan your <em>stay.</em></h2>
      <p className="plan-intro">Check your details and tell us how to reach you. We’ll reply with availability and pricing.</p>
      <form className="plan-form" onSubmit={submit} noValidate>
        <div className="plan-row">
          <label>Villa<select name="villa" value={villa} onChange={event => {
            const next = event.target.value;
            if (!isVillaSlug(next)) return;
            setVilla(next); setDates({ checkIn: '', checkOut: '' });
            if (Number(guests) > (villaOption(next)?.capacity ?? 0)) setGuests('');
          }}><option value="" disabled>Choose a villa</option>{villaOptions.map(option => <option key={option.slug} value={option.slug}>{option.name}</option>)}</select></label>
          <label>Guests<select name="guests" value={guests} onChange={event => setGuests(event.target.value)}><option value="" disabled>Select guests</option>{Array.from({ length: capacity }, (_, index) => index + 1).map(count => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}</select></label>
        </div>
        <div className="plan-row">
          <div className="plan-field"><span>Check-in</span><DatePickerField villa={villa} mode="checkIn" checkIn={dates.checkIn} checkOut={dates.checkOut} name="planCheckIn" placeholder="Choose a date" label="Check-in date" onSelect={date => setDates(current => ({ checkIn: date, checkOut: current.checkOut > date ? current.checkOut : '' }))}/></div>
          <div className="plan-field"><span>Check-out</span><DatePickerField villa={villa} mode="checkOut" checkIn={dates.checkIn} checkOut={dates.checkOut} name="planCheckOut" placeholder="Choose a date" label="Check-out date" onSelect={date => setDates(current => ({ ...current, checkOut: date }))}/></div>
        </div>
        <div className="plan-row">
          <label>Your name<input name="name" autoComplete="name" placeholder="What should we call you?" maxLength={100}/></label>
          <label>Email or phone<input name="contact" autoComplete="email" placeholder="Where can we reach you?" maxLength={150}/></label>
        </div>
        <label>Anything else? <span className="optional">(optional)</span><textarea name="message" rows={2} maxLength={1500} placeholder="A celebration, food preferences, budget…"/></label>
        <label className="booking-trap" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
        <p className="form-error" role="alert">{error}</p>
        <button className="button button-green plan-submit" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send enquiry'} <Arrow diagonal/></button>
      </form>
    </>}
  </dialog>;
}
