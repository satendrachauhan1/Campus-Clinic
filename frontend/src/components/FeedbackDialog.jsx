import { CheckCircle2, CircleAlert, X } from 'lucide-react';
import { createPortal } from 'react-dom';

export default function FeedbackDialog({ open, title, message, type = 'success', onClose, onConfirm, confirmLabel = 'Confirm' }) {
  if (!open) return null;
  const Icon = type === 'success' ? CheckCircle2 : CircleAlert;
  return createPortal(<div className="feedback-backdrop" role="presentation"><section className={`feedback-dialog ${type}`} role="alertdialog" aria-modal="true" aria-labelledby="feedback-title" aria-describedby="feedback-message"><button className="feedback-close" type="button" onClick={onClose} aria-label="Close message"><X size={20}/></button><Icon className="feedback-icon" size={76} strokeWidth={1.8}/><h2 id="feedback-title">{title}</h2><p id="feedback-message">{message}</p>{type === 'confirm' ? <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}><button type="button" className="btn btn-outline" onClick={onClose}>Keep appointment</button><button type="button" className="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button></div> : <button type="button" className="btn btn-primary" onClick={onClose}>OK</button>}</section></div>, document.body);
}
