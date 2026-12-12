/**
 * Comptes de l'instance (réservé à l'administrateur).
 */

export interface AdminAccount {
  id: string
  username: string | null
  email: string
  first_name: string | null
  last_name: string | null
  active: boolean
  is_admin: boolean
  is_self: boolean
  created_at: string
  last_login_at: string | null
}

export interface NewAccount {
  first_name: string
  last_name: string
  email: string
  pin: string
}


async function send<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) {
    let detail = 'Action impossible pour le moment.'
    try {
      const data = await response.json()
      if (typeof data?.detail === 'string') detail = data.detail
    } catch {
      // Réponse sans JSON : message générique.
    }
    throw new Error(detail)
  }
  return response.json() as Promise<T>
}


function json(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}


export function fetchAccounts(): Promise<AdminAccount[]> {
  return send('/api/admin/accounts')
}


export function setAccountActive(id: string, active: boolean): Promise<AdminAccount> {
  return send(`/api/admin/accounts/${id}`, json('PATCH', { active }))
}


export function setAccountAdmin(id: string, isAdmin: boolean): Promise<AdminAccount> {
  return send(`/api/admin/accounts/${id}/admin`, json('PUT', { is_admin: isAdmin }))
}


export function resetAccountPin(id: string, pin: string): Promise<AdminAccount> {
  return send(`/api/admin/accounts/${id}/pin`, json('POST', { pin }))
}


export function createAccount(account: NewAccount): Promise<{ username: string, email: string }> {
  return send('/api/auth/register', json('POST', account))
}


export interface AccountIdentity {
  first_name: string
  last_name: string
  email: string
  username: string
}


export function updateAccount(id: string, identity: AccountIdentity): Promise<AdminAccount> {
  return send(`/api/admin/accounts/${id}`, json('PUT', identity))
}


export async function deleteAccount(id: string): Promise<void> {
  const response = await fetch(`/api/admin/accounts/${id}`, { method: 'DELETE' })
  if (!response.ok) {
    let detail = 'Suppression impossible pour le moment.'
    try {
      const data = await response.json()
      if (typeof data?.detail === 'string') detail = data.detail
    } catch {
      // Réponse sans JSON : message générique.
    }
    throw new Error(detail)
  }
}
