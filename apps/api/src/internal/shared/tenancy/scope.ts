/** Rows owned by one municipality. Every staff request runs under the caller's active organization. */
export interface OrganizationScope {
  readonly kind: 'organization';
  readonly organizationId: string;
}

/** Rows no municipality owns yet: a citizen report filed outside every municipality's reach. */
export interface UnassignedScope {
  readonly kind: 'unassigned';
}

/** Every municipality at once. Only global citizen views and report routing may ask for it. */
export interface AllScope {
  readonly kind: 'all';
}

/**
 * The districts a metropolitan municipality oversees. It reads their rows and never writes them,
 * so it is not a {@link WriteScope}.
 */
export interface DistrictsScope {
  readonly kind: 'districts';
  readonly organizationIds: readonly string[];
}

/** A scope a row can be written under: a row always has one owner, or none. */
export type WriteScope = OrganizationScope | UnassignedScope;
export type Scope = WriteScope | AllScope | DistrictsScope;

export function organizationScope(organizationId: string): OrganizationScope {
  if (!organizationId) {
    throw new Error('An organization scope needs an organization id.');
  }
  return { kind: 'organization', organizationId };
}

/** An empty list would read nothing and hide the mistake that produced it, so it is refused. */
export function districtsScope(organizationIds: readonly string[]): DistrictsScope {
  if (organizationIds.length === 0 || organizationIds.some((id) => !id)) {
    throw new Error('A districts scope needs at least one organization id.');
  }
  return { kind: 'districts', organizationIds: [...organizationIds] };
}

export const unassignedScope: UnassignedScope = { kind: 'unassigned' };

export const allOrganizations: AllScope = { kind: 'all' };
