import type { Access, FieldAccess, PayloadRequest } from 'payload'

/**
 * Kto ma dostęp do panelu sklepu. W systemie są dwa rodzaje kont: użytkownicy panelu (właściciel sklepu)
 * i pracownicy produkcji. Uprawnienia do sklepu, zamówień i danych klientów mają wyłącznie ci pierwsi —
 * dlatego wszędzie sprawdzamy rodzaj konta, a nie samo zalogowanie.
 */
export const isShopUser = (req: PayloadRequest): boolean => req.user?.collection === 'users'

export const isAdmin: Access = ({ req }) => isShopUser(req)

export const isAdminField: FieldAccess = ({ req }) => isShopUser(req)

export const anyone: Access = () => true

export const nobody: Access = () => false

export const nobodyField: FieldAccess = () => false

/** Klienci widzą tylko opublikowane wpisy; administrator widzi także szkice. */
export const publishedOrAdmin: Access = ({ req }) => {
  if (isShopUser(req)) return true
  return { _status: { equals: 'published' } }
}

/** Klienci widzą tylko aktywne pozycje (np. metody dostawy). */
export const activeOrAdmin: Access = ({ req }) => {
  if (isShopUser(req)) return true
  return { active: { equals: true } }
}
