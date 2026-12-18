export type SeedRoute = {
  name: string;
  description: string;
  /** Stops in driving order: latitude, longitude, street. The first one is the start point. */
  stops: ReadonlyArray<readonly [lat: number, lng: number, street: string]>;
  /** 0 is Sunday. */
  days: readonly number[];
  startHour: number;
  durationMinutes: number;
  /** Where the truck ends the route, such as a transfer station. */
  depot?: readonly [lat: number, lng: number];
};

const MON_SAT = [1, 2, 3, 4, 5, 6];
const MON_WED_FRI = [1, 3, 5];
const TUE_THU_SAT = [2, 4, 6];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/**
 * Invented collection routes across Lima. The stops sit near real avenues, and OSRM moves each one
 * onto the closest street, so the coordinates only need to be close.
 */
export const extraRoutes: readonly SeedRoute[] = [
  {
    name: 'Ruta Arequipa Norte',
    description: 'Avenida Arequipa entre Lince y San Isidro.',
    stops: [
      [-12.0838, -77.0349, 'Av. Arequipa'],
      [-12.0905, -77.0337, 'Av. Arequipa'],
      [-12.0972, -77.0323, 'Av. Arequipa'],
      [-12.1021, -77.0309, 'Av. Arequipa'],
      [-12.1089, -77.0287, 'Av. Arequipa'],
    ],
    days: MON_SAT,
    startHour: 6,
    durationMinutes: 150,
  },
  {
    name: 'Ruta Miraflores Costa',
    description: 'Malecón y parques frente al mar de Miraflores.',
    stops: [
      [-12.1115, -77.0439, 'Malecón de la Reserva'],
      [-12.1209, -77.0425, 'Malecón Cisneros'],
      [-12.1263, -77.0371, 'Parque Domodossola'],
      [-12.1319, -77.0302, 'Av. Larco'],
      [-12.1203, -77.0299, 'Parque Kennedy'],
    ],
    days: EVERY_DAY,
    startHour: 5,
    durationMinutes: 120,
  },
  {
    name: 'Ruta San Isidro Financiero',
    description: 'Centro financiero y Av. Javier Prado.',
    stops: [
      [-12.0949, -77.0516, 'Av. Javier Prado Oeste'],
      [-12.0925, -77.0408, 'Av. Javier Prado Oeste'],
      [-12.0916, -77.0306, 'Av. Javier Prado Este'],
      [-12.0989, -77.0364, 'Av. República de Panamá'],
      [-12.1039, -77.0376, 'Av. Camino Real'],
    ],
    days: MON_SAT,
    startHour: 6,
    durationMinutes: 140,
  },
  {
    name: 'Ruta Barranco Bohemio',
    description: 'Calles del centro de Barranco y bajada a la playa.',
    stops: [
      [-12.1459, -77.0207, 'Av. Grau'],
      [-12.1491, -77.0213, 'Parque Municipal'],
      [-12.1509, -77.0232, 'Bajada de los Baños'],
      [-12.1458, -77.0258, 'Av. Pedro de Osma'],
      [-12.1436, -77.0183, 'Av. San Martín'],
    ],
    days: MON_WED_FRI,
    startHour: 7,
    durationMinutes: 90,
  },
  {
    name: 'Ruta Surco Monterrico',
    description: 'Monterrico y Av. Primavera.',
    stops: [
      [-12.1034, -76.9695, 'Av. Primavera'],
      [-12.1096, -76.9772, 'Av. Primavera'],
      [-12.1158, -76.9867, 'Av. Caminos del Inca'],
      [-12.1236, -76.9921, 'Av. Tomás Marsano'],
      [-12.1301, -76.9996, 'Av. Benavides'],
    ],
    days: TUE_THU_SAT,
    startHour: 7,
    durationMinutes: 160,
  },
  {
    name: 'Ruta San Borja Sur',
    description: 'Av. San Luis y Av. Aviación.',
    stops: [
      [-12.1048, -77.0032, 'Av. San Luis'],
      [-12.1066, -76.9959, 'Av. San Luis'],
      [-12.1116, -76.9987, 'Av. Aviación'],
      [-12.1184, -77.0008, 'Av. Aviación'],
      [-12.1149, -77.0076, 'Av. San Borja Sur'],
    ],
    days: MON_WED_FRI,
    startHour: 6,
    durationMinutes: 120,
  },
  {
    name: 'Ruta La Molina Universitaria',
    description: 'Av. La Molina y entorno de la universidad agraria.',
    stops: [
      [-12.0867, -76.9453, 'Av. La Molina'],
      [-12.0824, -76.9371, 'Av. La Molina'],
      [-12.0817, -76.9253, 'Av. La Molina'],
      [-12.0747, -76.9407, 'Av. Raúl Ferrero'],
      [-12.0925, -76.9495, 'Av. Los Constructores'],
    ],
    days: TUE_THU_SAT,
    startHour: 7,
    durationMinutes: 170,
  },
  {
    name: 'Ruta Jesús María Campo de Marte',
    description: 'Campo de Marte y Av. Salaverry.',
    stops: [
      [-12.0705, -77.0427, 'Av. 28 de Julio'],
      [-12.0711, -77.0506, 'Av. Salaverry'],
      [-12.0788, -77.0535, 'Av. Salaverry'],
      [-12.0837, -77.0504, 'Av. General Garzón'],
      [-12.0764, -77.0444, 'Av. Brasil'],
    ],
    days: MON_SAT,
    startHour: 6,
    durationMinutes: 130,
  },
  {
    name: 'Ruta Magdalena del Mar',
    description: 'Av. Brasil y la costa de Magdalena.',
    stops: [
      [-12.0875, -77.0654, 'Av. Brasil'],
      [-12.0918, -77.0734, 'Av. Brasil'],
      [-12.0968, -77.0795, 'Av. del Ejército'],
      [-12.0895, -77.0765, 'Av. La Marina'],
      [-12.0833, -77.0694, 'Av. Sucre'],
    ],
    days: MON_WED_FRI,
    startHour: 7,
    durationMinutes: 110,
  },
  {
    name: 'Ruta San Miguel Costanera',
    description: 'Av. La Marina y la Costanera de San Miguel.',
    stops: [
      [-12.0775, -77.0911, 'Av. La Marina'],
      [-12.0731, -77.0824, 'Av. La Marina'],
      [-12.0771, -77.0956, 'Av. Universitaria'],
      [-12.0828, -77.0989, 'Av. Costanera'],
      [-12.0817, -77.0855, 'Av. Elmer Faucett'],
    ],
    days: TUE_THU_SAT,
    startHour: 6,
    durationMinutes: 130,
  },
  {
    name: 'Ruta Pueblo Libre Histórico',
    description: 'Plaza Bolívar y Av. Bolívar.',
    stops: [
      [-12.0728, -77.0625, 'Plaza Bolívar'],
      [-12.0766, -77.0629, 'Av. Bolívar'],
      [-12.0705, -77.0687, 'Av. Sucre'],
      [-12.0679, -77.0605, 'Av. La Mar'],
      [-12.0745, -77.0577, 'Av. Brasil'],
    ],
    days: MON_SAT,
    startHour: 7,
    durationMinutes: 100,
  },
  {
    name: 'Ruta Breña y Cercado Oeste',
    description: 'Av. Venezuela y Av. Alfonso Ugarte.',
    stops: [
      [-12.0568, -77.0572, 'Av. Venezuela'],
      [-12.0555, -77.0497, 'Av. Alfonso Ugarte'],
      [-12.0602, -77.0454, 'Av. Bolivia'],
      [-12.0567, -77.0422, 'Av. Tingo María'],
      [-12.0529, -77.0522, 'Av. Zorritos'],
    ],
    days: MON_SAT,
    startHour: 5,
    durationMinutes: 120,
  },
  {
    name: 'Ruta Rímac Alameda',
    description: 'Alameda de los Descalzos y Av. Francisco Pizarro.',
    stops: [
      [-12.0364, -77.0451, 'Av. Francisco Pizarro'],
      [-12.0309, -77.0434, 'Av. Francisco Pizarro'],
      [-12.0295, -77.0381, 'Av. Morales Duárez'],
      [-12.0334, -77.0332, 'Jr. Trujillo'],
      [-12.0411, -77.0377, 'Alameda de los Descalzos'],
    ],
    days: EVERY_DAY,
    startHour: 6,
    durationMinutes: 140,
  },
  {
    name: 'Ruta La Victoria Gamarra',
    description: 'Mercado y emporio de Gamarra.',
    stops: [
      [-12.0634, -77.0158, 'Jr. Gamarra'],
      [-12.0679, -77.0126, 'Av. Aviación'],
      [-12.0724, -77.0192, 'Av. Isabel la Católica'],
      [-12.0657, -77.0245, 'Av. México'],
      [-12.0611, -77.0213, 'Av. Parinacochas'],
    ],
    days: EVERY_DAY,
    startHour: 4,
    durationMinutes: 150,
  },
  {
    name: 'Ruta San Martín de Porres Norte',
    description: 'Av. Tomás Valle y Av. Perú.',
    stops: [
      [-12.0105, -77.0841, 'Av. Perú'],
      [-12.0013, -77.0867, 'Av. Perú'],
      [-11.9962, -77.0791, 'Av. Tomás Valle'],
      [-12.0034, -77.0707, 'Av. Alfredo Mendiola'],
      [-12.0112, -77.0768, 'Av. Los Alisos'],
    ],
    days: MON_WED_FRI,
    startHour: 6,
    durationMinutes: 170,
  },
  {
    name: 'Ruta Los Olivos Panamericana',
    description: 'Panamericana Norte y Av. Carlos Izaguirre.',
    stops: [
      [-11.9857, -77.0726, 'Av. Alfredo Mendiola'],
      [-11.9769, -77.0707, 'Av. Carlos Izaguirre'],
      [-11.9702, -77.0654, 'Av. Carlos Izaguirre'],
      [-11.9631, -77.0728, 'Av. Universitaria'],
      [-11.9747, -77.0782, 'Av. Las Palmeras'],
    ],
    days: TUE_THU_SAT,
    startHour: 6,
    durationMinutes: 160,
  },
  {
    name: 'Ruta Comas Collique',
    description: 'Av. Túpac Amaru y Av. Belaúnde.',
    stops: [
      [-11.9547, -77.0583, 'Av. Túpac Amaru'],
      [-11.9467, -77.0521, 'Av. Túpac Amaru'],
      [-11.9391, -77.0441, 'Av. Belaúnde'],
      [-11.9322, -77.0562, 'Av. Universitaria'],
      [-11.9453, -77.0629, 'Av. Los Incas'],
    ],
    days: MON_SAT,
    startHour: 6,
    durationMinutes: 170,
  },
  {
    name: 'Ruta San Juan de Lurigancho Este',
    description: 'Av. Próceres de la Independencia y Av. Canto Grande.',
    stops: [
      [-12.0106, -77.0089, 'Av. Próceres de la Independencia'],
      [-11.9967, -77.0019, 'Av. Próceres de la Independencia'],
      [-11.9832, -76.9968, 'Av. Próceres de la Independencia'],
      [-11.9709, -76.9885, 'Av. Canto Grande'],
      [-11.9638, -76.9784, 'Av. Los Jazmines'],
    ],
    days: MON_SAT,
    startHour: 5,
    durationMinutes: 180,
  },
  {
    name: 'Ruta Ate Vitarte',
    description: 'Carretera Central y Av. Nicolás Ayllón.',
    stops: [
      [-12.0241, -76.9368, 'Carretera Central'],
      [-12.0267, -76.9235, 'Carretera Central'],
      [-12.0283, -76.9102, 'Carretera Central'],
      [-12.0369, -76.9217, 'Av. Nicolás Ayllón'],
      [-12.0443, -76.9311, 'Av. Separadora Industrial'],
    ],
    days: TUE_THU_SAT,
    startHour: 6,
    durationMinutes: 170,
  },
  {
    name: 'Ruta Chorrillos Villa',
    description: 'Av. Defensores del Morro y Av. Huaylas.',
    stops: [
      [-12.1672, -77.0166, 'Av. Huaylas'],
      [-12.1761, -77.0123, 'Av. Huaylas'],
      [-12.1829, -77.0144, 'Av. Defensores del Morro'],
      [-12.1691, -77.0229, 'Av. Alejandro Iglesias'],
      [-12.1587, -77.0102, 'Av. Paseo de la República'],
    ],
    days: MON_WED_FRI,
    startHour: 7,
    durationMinutes: 140,
  },
  {
    name: 'Ruta Villa El Salvador Parque Industrial',
    description: 'Av. Pachacútec y Av. Revolución.',
    stops: [
      [-12.2038, -76.9375, 'Av. Pachacútec'],
      [-12.2114, -76.9358, 'Av. Revolución'],
      [-12.2182, -76.9327, 'Av. Mariano Pastor Sevilla'],
      [-12.2217, -76.9423, 'Av. El Sol'],
      [-12.2095, -76.9493, 'Av. Central'],
    ],
    days: MON_SAT,
    startHour: 6,
    durationMinutes: 180,
  },
];

/**
 * The municipality that runs each route, by district slug. A route missing here belongs to the
 * seeded municipality, which stands for Cercado de Lima and Arequipa.
 */
export const routeDistricts: Readonly<Record<string, string>> = {
  'Ruta Miraflores Costa': 'miraflores',
  'Ruta San Isidro Financiero': 'san-isidro',
  'Ruta Barranco Bohemio': 'barranco',
  'Ruta Surco Monterrico': 'santiago-de-surco',
  'Ruta San Borja Sur': 'san-borja',
  'Ruta La Molina Universitaria': 'la-molina',
  'Ruta Jesús María Campo de Marte': 'jesus-maria',
  'Ruta Magdalena del Mar': 'magdalena-del-mar',
  'Ruta San Miguel Costanera': 'san-miguel',
  'Ruta Pueblo Libre Histórico': 'pueblo-libre',
  'Ruta Breña y Cercado Oeste': 'brena',
  'Ruta Rímac Alameda': 'rimac',
  'Ruta La Victoria Gamarra': 'la-victoria',
  'Ruta San Martín de Porres Norte': 'san-martin-de-porres',
  'Ruta Los Olivos Panamericana': 'los-olivos',
  'Ruta Comas Collique': 'comas',
  'Ruta San Juan de Lurigancho Este': 'san-juan-de-lurigancho',
  'Ruta Ate Vitarte': 'ate',
  'Ruta Chorrillos Villa': 'chorrillos',
  'Ruta Villa El Salvador Parque Industrial': 'villa-el-salvador',
};
