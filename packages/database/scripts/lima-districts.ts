/**
 * The district municipalities of Lima province besides Cercado de Lima (150101), which the
 * Municipalidad Metropolitana de Lima governs itself. INEI's file names districts in upper case
 * without accents and calls Pueblo Libre by its legal name, Magdalena Vieja, so the names live here.
 */
export const limaDistricts: ReadonlyArray<{ ubigeo: string; name: string }> = [
  { ubigeo: '150102', name: 'Ancón' },
  { ubigeo: '150103', name: 'Ate' },
  { ubigeo: '150104', name: 'Barranco' },
  { ubigeo: '150105', name: 'Breña' },
  { ubigeo: '150106', name: 'Carabayllo' },
  { ubigeo: '150107', name: 'Chaclacayo' },
  { ubigeo: '150108', name: 'Chorrillos' },
  { ubigeo: '150109', name: 'Cieneguilla' },
  { ubigeo: '150110', name: 'Comas' },
  { ubigeo: '150111', name: 'El Agustino' },
  { ubigeo: '150112', name: 'Independencia' },
  { ubigeo: '150113', name: 'Jesús María' },
  { ubigeo: '150114', name: 'La Molina' },
  { ubigeo: '150115', name: 'La Victoria' },
  { ubigeo: '150116', name: 'Lince' },
  { ubigeo: '150117', name: 'Los Olivos' },
  { ubigeo: '150118', name: 'Lurigancho' },
  { ubigeo: '150119', name: 'Lurín' },
  { ubigeo: '150120', name: 'Magdalena del Mar' },
  { ubigeo: '150121', name: 'Pueblo Libre' },
  { ubigeo: '150122', name: 'Miraflores' },
  { ubigeo: '150123', name: 'Pachacámac' },
  { ubigeo: '150124', name: 'Pucusana' },
  { ubigeo: '150125', name: 'Puente Piedra' },
  { ubigeo: '150126', name: 'Punta Hermosa' },
  { ubigeo: '150127', name: 'Punta Negra' },
  { ubigeo: '150128', name: 'Rímac' },
  { ubigeo: '150129', name: 'San Bartolo' },
  { ubigeo: '150130', name: 'San Borja' },
  { ubigeo: '150131', name: 'San Isidro' },
  { ubigeo: '150132', name: 'San Juan de Lurigancho' },
  { ubigeo: '150133', name: 'San Juan de Miraflores' },
  { ubigeo: '150134', name: 'San Luis' },
  { ubigeo: '150135', name: 'San Martín de Porres' },
  { ubigeo: '150136', name: 'San Miguel' },
  { ubigeo: '150137', name: 'Santa Anita' },
  { ubigeo: '150138', name: 'Santa María del Mar' },
  { ubigeo: '150139', name: 'Santa Rosa' },
  { ubigeo: '150140', name: 'Santiago de Surco' },
  { ubigeo: '150141', name: 'Surquillo' },
  { ubigeo: '150142', name: 'Villa El Salvador' },
  { ubigeo: '150143', name: 'Villa María del Triunfo' },
];

/** "San Martín de Porres" becomes "san-martin-de-porres". */
export function slugOf(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-');
}
