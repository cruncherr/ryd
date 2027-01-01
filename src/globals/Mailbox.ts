import type { GlobalConfig } from 'payload'

import { isAdmin, nobodyField } from '@/access'

/**
 * Skrzynka, z której sklep wysyła e-maile. Szef wpisuje ją na stronie /praca/uruchomienie, a sklep zapisuje dane
 * dopiero po udanej próbie. Hasło jest zaszyfrowane kluczem serwera i żaden adres API go nie oddaje.
 */
export const Mailbox: GlobalConfig = {
  slug: 'mailbox',
  label: 'Poczta sklepu',
  admin: { hidden: true },
  access: { read: isAdmin, update: isAdmin },
  fields: [
    { name: 'address', type: 'email', label: 'Adres skrzynki' },
    { name: 'user', type: 'text', label: 'Login' },
    { name: 'host', type: 'text', label: 'Serwer poczty wychodzącej' },
    { name: 'port', type: 'number', label: 'Port' },
    { name: 'secret', type: 'text', label: 'Hasło (zaszyfrowane)', access: { read: nobodyField, create: nobodyField, update: nobodyField } },
  ],
}
