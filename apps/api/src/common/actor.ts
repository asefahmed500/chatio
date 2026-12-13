const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** API-key / integration actors are not User rows — never write them into UUID FKs. */
export function actorUserId(actorId: string | null | undefined): string | null {
  return actorId && UUID.test(actorId) ? actorId : null;
}

/** Stable string label for tickets events and audit metadata. */
export function actorLabel(actorId: string | null | undefined): string | null {
  return actorId ?? null;
}
