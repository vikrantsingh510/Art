import { IconWhatsapp } from './icons';
import { resolveWhatsappFloatHref } from '@/lib/whatsapp-enquiry';

export function WhatsappFloat({ enquiry }) {
  const href = resolveWhatsappFloatHref(enquiry);
  if (!href) {
    return null;
  }

  return (
    <a
      className="whatsapp-float fixed z-40 inline-flex items-center justify-center gap-2 text-sm"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      title="Chat on WhatsApp"
    >
      <IconWhatsapp className="h-5 w-5" />
      <span>WhatsApp</span>
    </a>
  );
}
