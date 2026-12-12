import type { SqlTag } from '../sql';
import type { OAuthProvider } from '../session';
import { normalizeEmail } from '../lib/email';

export type SocialProfile = {
  email: string;
  providerSub: string;
  apellido: string;
  nombre: string;
  dni?: string;
};

export async function upsertCuentaSocialAfterOAuth(
  query: SqlTag,
  provider: OAuthProvider,
  profile: { sub: string; email: string; apellido: string; nombre: string }
): Promise<SocialProfile> {
  const email = normalizeEmail(profile.email);
  const existing = await query`
    SELECT socio_dni, nombre_perfil, apellido_perfil FROM cuenta_social
    WHERE proveedor = ${provider} AND proveedor_sub = ${profile.sub}
    LIMIT 1
  `;
  let socioDni: string | undefined;
  let apellido = profile.apellido;
  let nombre = profile.nombre;

  if (existing.length) {
    const row = existing[0];
    socioDni = row.socio_dni ? String(row.socio_dni) : undefined;
    if (socioDni) {
      const s = await query`SELECT apellido, nombre FROM socio WHERE dni = ${socioDni} LIMIT 1`;
      if (s.length) {
        apellido = String(s[0].apellido);
        nombre = String(s[0].nombre);
      }
    }
  }

  await query`
    INSERT INTO cuenta_social (proveedor, email, proveedor_sub, socio_dni, nombre_perfil, apellido_perfil)
    VALUES (${provider}, ${email}, ${profile.sub}, ${socioDni ?? null}, ${nombre}, ${apellido})
    ON CONFLICT (proveedor, proveedor_sub) DO UPDATE SET
      email = EXCLUDED.email,
      nombre_perfil = EXCLUDED.nombre_perfil,
      apellido_perfil = EXCLUDED.apellido_perfil,
      updated_at = now()
  `;

  return {
    email,
    providerSub: profile.sub,
    apellido,
    nombre,
    dni: socioDni,
  };
}

export async function linkDniToCuentaSocial(
  query: SqlTag,
  provider: OAuthProvider,
  providerSub: string,
  dni: string,
  apellido: string,
  nombre: string
): Promise<void> {
  const socios = await query`SELECT apellido, nombre FROM socio WHERE dni = ${dni} LIMIT 1`;
  let ap = apellido;
  let nom = nombre;
  if (socios.length) {
    ap = String(socios[0].apellido);
    nom = String(socios[0].nombre);
  } else {
    await query`
      INSERT INTO socio (dni, apellido, nombre) VALUES (${dni}, ${ap}, ${nom})
    `;
  }
  await query`
    UPDATE cuenta_social SET socio_dni = ${dni}, updated_at = now()
    WHERE proveedor = ${provider} AND proveedor_sub = ${providerSub}
  `;
}