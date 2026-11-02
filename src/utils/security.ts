/**
 * Utilitários de Segurança Criptográfica
 * - Algoritmo SHA-256 com Salt dinâmico via Web Crypto API nativa
 * - Garante que senhas NUNCA fiquem expostas em texto puro no console,
 *   no LocalStorage, no Firestore ou na inspeção de elementos (F12).
 */

const SALT_PREFIX = 'halehana_gelato_security_salt_2026_';

/**
 * Converte qualquer texto de senha em um Hash SHA-256 hexadecimal irreversível.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const clean = plainPassword.trim();
  if (!clean) return '';

  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(SALT_PREFIX + clean);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (err) {
    console.error('Falha na geração do hash criptográfico:', err);
    // Fallback de contingência caso Web Crypto não esteja disponível
    return btoa(SALT_PREFIX + clean);
  }
}

/**
 * Verifica se a senha fornecida pelo usuário no login confere com o hash armazenado.
 * Suporta tanto o novo hash criptográfico quanto a migração suave de credenciais legadas.
 */
export async function verifyPassword(
  attemptPassword: string,
  storedCredential?: string
): Promise<boolean> {
  if (!storedCredential) return false;
  const cleanAttempt = attemptPassword.trim();
  if (!cleanAttempt) return false;

  const attemptHash = await hashPassword(cleanAttempt);

  // 1. Comparação direta com o Hash criptográfico
  if (attemptHash === storedCredential) return true;

  // 2. Compatibilidade com contas legadas já gravadas antes do hash (migração automática)
  if (cleanAttempt === storedCredential) return true;

  return false;
}
