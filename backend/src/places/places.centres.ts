import { PLACES } from './places.data';

/**
 * Approximate centres of cities and districts (WGS84, about ±1–2 km).
 * Used to place listings on the map when the advertiser gave no position: the marker then stands for
 * the district (or city), never for the building. That keeps addresses private and the map honest.
 * A place without an entry here has no map position; its listings stay in the text results only.
 */
export const PLACE_CENTRES: Record<string, [lat: number, lng: number]> = {
  // Syria – cities
  'sy-damascus': [33.513, 36.292],
  'sy-jaramana': [33.486, 36.346],
  'sy-qudsaya': [33.533, 36.236],
  'sy-sahnaya': [33.428, 36.276],
  'sy-douma': [33.572, 36.402],
  'sy-al-tall': [33.61, 36.31],
  'sy-aleppo': [36.202, 37.134],
  'sy-homs': [34.731, 36.709],
  'sy-hama': [35.131, 36.757],
  'sy-latakia': [35.523, 35.792],
  'sy-jableh': [35.361, 35.926],
  'sy-tartus': [34.889, 35.887],
  'sy-baniyas': [35.182, 35.94],
  'sy-idlib': [35.931, 36.633],
  'sy-raqqa': [35.952, 39.009],
  'sy-deir-ez-zor': [35.336, 40.141],
  'sy-hasakah': [36.502, 40.747],
  'sy-qamishli': [37.052, 41.223],
  'sy-daraa': [32.626, 36.106],
  'sy-suwayda': [32.709, 36.567],
  // Damascus
  'sy-damascus-mezzeh': [33.503, 36.252],
  'sy-damascus-malki': [33.519, 36.278],
  'sy-damascus-abu-rummaneh': [33.516, 36.284],
  'sy-damascus-kafr-sousa': [33.497, 36.275],
  'sy-damascus-baramkeh': [33.506, 36.288],
  'sy-damascus-muhajirin': [33.526, 36.277],
  'sy-damascus-rukn-al-din': [33.538, 36.3],
  'sy-damascus-midan': [33.492, 36.302],
  'sy-damascus-bab-touma': [33.513, 36.315],
  'sy-damascus-qassaa': [33.521, 36.318],
  'sy-damascus-shaalan': [33.516, 36.291],
  'sy-damascus-shaghour': [33.505, 36.311],
  'sy-damascus-dummar': [33.54, 36.22],
  // Aleppo
  'sy-aleppo-new-aleppo': [36.205, 37.1],
  'sy-aleppo-furqan': [36.222, 37.115],
  'sy-aleppo-shahba': [36.229, 37.108],
  'sy-aleppo-aziziyah': [36.21, 37.149],
  'sy-aleppo-jamiliyah': [36.207, 37.14],
  'sy-aleppo-sabil': [36.217, 37.127],
  // Homs, Latakia
  'sy-homs-inshaat': [34.722, 36.705],
  'sy-homs-waer': [34.744, 36.668],
  'sy-homs-ghouta-homs': [34.727, 36.698],
  'sy-latakia-ziraa': [35.533, 35.8],
  'sy-latakia-raml-shamali': [35.54, 35.785],

  // Germany – cities
  'de-berlin': [52.52, 13.405],
  'de-hamburg': [53.551, 9.994],
  'de-muenchen': [48.137, 11.576],
  'de-koeln': [50.938, 6.96],
  'de-frankfurt': [50.11, 8.682],
  'de-stuttgart': [48.776, 9.183],
  'de-duesseldorf': [51.227, 6.774],
  'de-leipzig': [51.34, 12.375],
  'de-dortmund': [51.514, 7.468],
  'de-essen': [51.456, 7.012],
  'de-bremen': [53.079, 8.802],
  'de-dresden': [51.05, 13.738],
  'de-hannover': [52.375, 9.732],
  'de-nuernberg': [49.452, 11.077],
  'de-bochum': [51.482, 7.216],
  'de-bonn': [50.737, 7.098],
  'de-mannheim': [49.487, 8.466],
  'de-karlsruhe': [49.007, 8.404],
  'de-mainz': [49.993, 8.247],
  'de-saarbruecken': [49.234, 6.997],
  // Berlin (Bezirke)
  'de-berlin-mitte': [52.527, 13.373],
  'de-berlin-friedrichshain-kreuzberg': [52.502, 13.425],
  'de-berlin-pankow': [52.597, 13.433],
  'de-berlin-charlottenburg-wilmersdorf': [52.5, 13.283],
  'de-berlin-spandau': [52.535, 13.2],
  'de-berlin-steglitz-zehlendorf': [52.43, 13.235],
  'de-berlin-tempelhof-schoeneberg': [52.443, 13.385],
  'de-berlin-neukoelln': [52.44, 13.445],
  'de-berlin-treptow-koepenick': [52.418, 13.59],
  'de-berlin-marzahn-hellersdorf': [52.535, 13.58],
  'de-berlin-lichtenberg': [52.533, 13.5],
  'de-berlin-reinickendorf': [52.6, 13.29],
  // Hamburg, Saarbrücken
  'de-hamburg-altona': [53.555, 9.9],
  'de-hamburg-eimsbuettel': [53.58, 9.95],
  'de-hamburg-wandsbek': [53.59, 10.09],
  'de-saarbruecken-st-johann': [49.235, 7.0],
  'de-saarbruecken-alt-saarbruecken': [49.23, 6.985],
  'de-saarbruecken-malstatt': [49.25, 6.975],
  'de-saarbruecken-dudweiler': [49.278, 7.035],
};

export type MapPrecision = 'approx' | 'district' | 'city';

/** Where a listing appears on the map: its rounded position, else its district centre, else its city centre. */
export function mapPosition(p: { latApprox: number | null; lngApprox: number | null; districtKey: string | null; cityKey: string | null }):
  | { lat: number; lng: number; precision: MapPrecision }
  | null {
  if (p.latApprox != null && p.lngApprox != null) return { lat: p.latApprox, lng: p.lngApprox, precision: 'approx' };
  const d = p.districtKey ? PLACE_CENTRES[p.districtKey] : undefined;
  if (d) return { lat: d[0], lng: d[1], precision: 'district' };
  const c = p.cityKey ? PLACE_CENTRES[p.cityKey] : undefined;
  if (c) return { lat: c[0], lng: c[1], precision: 'city' };
  return null;
}

/** Place keys whose centre lies inside the box – for listings that have no own position. */
export function centresInBox(box: { west: number; south: number; east: number; north: number }) {
  const districts: string[] = [];
  const cities: string[] = [];
  for (const [key, [lat, lng]] of Object.entries(PLACE_CENTRES)) {
    if (lat < box.south || lat > box.north || lng < box.west || lng > box.east) continue;
    (KIND.get(key) === 'district' ? districts : cities).push(key);
  }
  return { districts, cities };
}

const KIND = new Map(PLACES.map((p) => [p.key, p.kind]));
