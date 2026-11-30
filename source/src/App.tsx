import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  Box,
  Calculator,
  Check,
  ChevronRight,
  Clock3,
  Database,
  Download,
  Gauge,
  GitBranch,
  Layers3,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  Navigation,
  PanelLeftClose,
  Plus,
  Route,
  Search,
  Settings,
  Sun,
  Target,
  Trash2,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { api } from '@appdeploy/client';

type Location = { id: string; name: string; address: string; x: number; y: number; lat: number; lng: number; type: 'Warehouse' | 'Delivery'; demand: number; customer?: string; priority?: 'Low' | 'Normal' | 'High' | 'Urgent'; weight?: number; timeWindow?: string; };
type Page =
  | 'Dashboard'
  | 'Delivery Locations'
  | 'Route Planner'
  | 'Route Optimization'
  | 'Calculus Laboratory'
  | 'Double Integrals'
  | 'Triple Integrals'
  | '3D Visualization Studio'
  | 'Mathematical Results'
  | 'Reports'
  | 'Settings';
type RouteMarker = { id: string; name: string; type: 'Warehouse' | 'Delivery'; lat: number; lng: number };
type GoogleRouteSummary = {
  order: string[];
  distanceKm: number;
  durationMinutes: number;
  costPKR: number;
  encodedPolyline: string;
  markers: RouteMarker[];
  legs: RouteLeg[];
};
type GoogleRouteResponse = {
  provider: string;
  originAddress: string;
  destinationAddress: string;
  original: GoogleRouteSummary;
  optimized: GoogleRouteSummary;
};
type Result = { order: string[]; distance: number; duration: number; cost: number; method: string; provider?: string; polyline?: string; markers?: RouteMarker[]; originAddress?: string; destinationAddress?: string; legs?: RouteLeg[]; };
type OptimizationResult = { algorithm: string; originalOrder: string[]; optimizedOrder: string[]; beforeDistance: number; afterDistance: number; beforeObjective: number; afterObjective: number; beforeCost: number; afterCost: number; improvement: number; iterations: number; history: { iteration: number; objective: number }[]; dijkstraPaths?: string[][]; edgeCount: number; beforeDuration?: number; afterDuration?: number; googleRoute?: Result; };
type FuelType = 'Petrol' | 'Diesel';
type VehicleId = 'motorcycle' | 'car' | 'small-truck' | 'large-truck';
type VehicleProfile = { id: VehicleId; category: string; fuelType: FuelType; consumption: string; name: string; registration: string; capacityKg: string; maintenancePerKm: string };
type VehicleSettings = {
  selectedVehicle: VehicleId;
  vehicles: VehicleProfile[];
  fuelPrices: Record<FuelType, string>;
  driverHourlyCost: string;
  tollCharges: string;
  loadingCharges: string;
  parkingCharges: string;
  otherExpenses: string;
  fixedTripCost: string;
  serviceMinutesPerDelivery: string;
  includeTolls: boolean;
  includeLoading: boolean;
  includeParking: boolean;
  includeOther: boolean;
  includeFixed: boolean;
};
type RouteLeg = { fromId: string; toId: string; fromName: string; toName: string; distanceKm: number; durationMinutes: number; serviceMinutes?: number; fuelLitres?: number; fuelCostPKR?: number };
type GoogleRouteCandidate = { order: string[]; distanceKm: number; durationMinutes: number; costPKR: number; encodedPolyline: string; markers: RouteMarker[]; legs: RouteLeg[] };

const nav: { label: Page; icon: typeof LayoutDashboard; group: string }[] = [
  { label: 'Dashboard', icon: LayoutDashboard, group: 'OPERATIONS' },
  { label: 'Delivery Locations', icon: MapPin, group: 'OPERATIONS' },
  { label: 'Route Planner', icon: Route, group: 'OPERATIONS' },
  { label: 'Route Optimization', icon: GitBranch, group: 'OPERATIONS' },
  { label: 'Calculus Laboratory', icon: Calculator, group: 'MATHEMATICS' },
  { label: 'Double Integrals', icon: Layers3, group: 'MATHEMATICS' },
  { label: 'Triple Integrals', icon: Box, group: 'MATHEMATICS' },
  { label: '3D Visualization Studio', icon: Navigation, group: 'MATHEMATICS' },
  { label: 'Mathematical Results', icon: Activity, group: 'INSIGHTS' },
  { label: 'Reports', icon: Truck, group: 'INSIGHTS' },
  { label: 'Settings', icon: Settings, group: 'SYSTEM' },
];
const seed: Location[] = [
  { id: 'wh-01', name: 'Central Distribution Hub', address: 'Korangi Industrial Area, Karachi', x: 0, y: 0, lat: 0, lng: 0, type: 'Warehouse', demand: 0, customer: 'SmartRoute Logistics', priority: 'Normal', weight: 0, timeWindow: '06:00–22:00' },
  { id: 'loc-01', name: 'Clifton Service Point', address: 'Block 5, Clifton, Karachi', x: 4.2, y: 2.1, lat: 4.2, lng: 2.1, type: 'Delivery', demand: 18, customer: 'Ayesha Traders', priority: 'High', weight: 8.5, timeWindow: '09:00–12:00' },
  { id: 'loc-02', name: 'Saddar Retail District', address: 'Preedy Street, Saddar, Karachi', x: 2.8, y: 4.6, lat: 2.8, lng: 4.6, type: 'Delivery', demand: 24, customer: 'Metro Retail', priority: 'Urgent', weight: 12, timeWindow: '10:00–14:00' },
  { id: 'loc-03', name: 'Gulshan Collection Centre', address: 'Block 13-D, Gulshan-e-Iqbal, Karachi', x: 7.1, y: 8.4, lat: 7.1, lng: 8.4, type: 'Delivery', demand: 12, customer: 'Gulshan Supplies', priority: 'Normal', weight: 5.2, timeWindow: '12:00–17:00' },
  { id: 'loc-04', name: 'DHA Phase 6 Outlet', address: 'Kh-e-Ittehad, DHA, Karachi', x: 1.4, y: 1.2, lat: 1.4, lng: 1.2, type: 'Delivery', demand: 15, customer: 'DHA Market', priority: 'High', weight: 7.4, timeWindow: '08:00–11:00' },
  { id: 'loc-05', name: 'North Nazimabad Depot', address: 'Block H, North Nazimabad, Karachi', x: 5.4, y: 9.2, lat: 5.4, lng: 9.2, type: 'Delivery', demand: 20, customer: 'Northline Goods', priority: 'Normal', weight: 10, timeWindow: '13:00–18:00' },
  { id: 'loc-06', name: 'PECHS Customer Desk', address: 'Shahrah-e-Quaideen, PECHS, Karachi', x: 3.3, y: 5.8, lat: 3.3, lng: 5.8, type: 'Delivery', demand: 9, customer: 'Pearl Electronics', priority: 'Low', weight: 3.1, timeWindow: '11:00–16:00' },
  { id: 'loc-07', name: 'Bahadurabad Pickup', address: 'Bahadurabad Commercial Area, Karachi', x: 4.8, y: 6.3, lat: 4.8, lng: 6.3, type: 'Delivery', demand: 14, customer: 'City Pharmacy', priority: 'Urgent', weight: 4.8, timeWindow: '09:00–13:00' },
  { id: 'loc-08', name: 'Malir Service Counter', address: 'Malir Cantt Road, Karachi', x: -2.4, y: -4.1, lat: -2.4, lng: -4.1, type: 'Delivery', demand: 11, customer: 'Malir Homeware', priority: 'Normal', weight: 6.6, timeWindow: '14:00–19:00' },
  { id: 'loc-09', name: 'Kemari Dispatch Point', address: 'Kemari Harbour Road, Karachi', x: -3.6, y: 3.2, lat: -3.6, lng: 3.2, type: 'Delivery', demand: 7, customer: 'Harbour Foods', priority: 'Low', weight: 2.9, timeWindow: '08:00–15:00' },
  { id: 'loc-10', name: 'Federal B Area Outlet', address: 'Block 15, Federal B Area, Karachi', x: 6.8, y: 7.1, lat: 6.8, lng: 7.1, type: 'Delivery', demand: 16, customer: 'FBA Wholesale', priority: 'High', weight: 9.3, timeWindow: '10:00–16:00' },
];
const dist = (a: Location, b: Location) => Math.hypot(b.x - a.x, b.y - a.y);
const fmt = (n: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(n);
const fmtPKR = (n: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
const defaultVehicleProfiles: VehicleProfile[] = [
  { id: 'motorcycle', category: 'Motorcycle / Bike', fuelType: 'Petrol', consumption: '2.5', name: '', registration: '', capacityKg: '', maintenancePerKm: '0' },
  { id: 'car', category: 'Car', fuelType: 'Petrol', consumption: '8', name: '', registration: '', capacityKg: '', maintenancePerKm: '0' },
  { id: 'small-truck', category: 'Small Delivery Truck', fuelType: 'Diesel', consumption: '12', name: '', registration: '', capacityKg: '', maintenancePerKm: '0' },
  { id: 'large-truck', category: 'Large Delivery Truck', fuelType: 'Diesel', consumption: '20', name: '', registration: '', capacityKg: '', maintenancePerKm: '0' },
];
const defaultVehicleSettings: VehicleSettings = {
  selectedVehicle: 'car',
  vehicles: defaultVehicleProfiles,
  fuelPrices: { Petrol: '', Diesel: '' },
  driverHourlyCost: '0',
  tollCharges: '0',
  loadingCharges: '0',
  parkingCharges: '0',
  otherExpenses: '0',
  fixedTripCost: '0',
  serviceMinutesPerDelivery: '5',
  includeTolls: false,
  includeLoading: false,
  includeParking: false,
  includeOther: false,
  includeFixed: false,
};
function normalizeVehicleSettings(value: unknown): VehicleSettings {
  if (!value || typeof value !== 'object') return defaultVehicleSettings;
  const saved = value as Partial<VehicleSettings>;
  const savedVehicles = Array.isArray(saved.vehicles) ? saved.vehicles : [];
  const text = (input: unknown, fallback: string) => typeof input === 'string' || typeof input === 'number' ? String(input) : fallback;
  const vehicles = defaultVehicleProfiles.map(defaultProfile => {
    const stored = savedVehicles.find(profile => profile?.id === defaultProfile.id);
    if (!stored) return defaultProfile;
    const fuelType: FuelType = stored.fuelType === 'Diesel' ? 'Diesel' : 'Petrol';
    return {
      ...defaultProfile,
      fuelType,
      consumption: text(stored.consumption, defaultProfile.consumption),
      name: text(stored.name, ''),
      registration: text(stored.registration, ''),
      capacityKg: text(stored.capacityKg, ''),
      maintenancePerKm: text(stored.maintenancePerKm, '0'),
    };
  });
  const prices = saved.fuelPrices && typeof saved.fuelPrices === 'object' ? saved.fuelPrices as Partial<Record<FuelType, string>> : {};
  return {
    ...defaultVehicleSettings,
    ...saved,
    selectedVehicle: vehicles.some(profile => profile.id === saved.selectedVehicle) ? saved.selectedVehicle! : defaultVehicleSettings.selectedVehicle,
    vehicles,
    fuelPrices: { Petrol: text(prices.Petrol, ''), Diesel: text(prices.Diesel, '') },
    driverHourlyCost: text(saved.driverHourlyCost, '0'),
    tollCharges: text(saved.tollCharges, '0'),
    loadingCharges: text(saved.loadingCharges, '0'),
    parkingCharges: text(saved.parkingCharges, '0'),
    otherExpenses: text(saved.otherExpenses, '0'),
    fixedTripCost: text(saved.fixedTripCost, '0'),
    serviceMinutesPerDelivery: text(saved.serviceMinutesPerDelivery, '5'),
  };
}
function calculateRouteCosts(route: Pick<Result, 'distance' | 'duration' | 'legs'>, vehicle: VehicleProfile, settings: VehicleSettings, deliveries: number) {
  const legs = route.legs || [];
  const distance = legs.length ? legs.reduce((sum, leg) => sum + leg.distanceKm, 0) : route.distance;
  const drivingMinutes = legs.length ? legs.reduce((sum, leg) => sum + leg.durationMinutes, 0) : route.duration;
  const configuredServiceMinutes = Math.max(0, Number(settings.serviceMinutesPerDelivery) || 0);
  const serviceMinutes = deliveries * configuredServiceMinutes;
  const consumption = Number(vehicle.consumption);
  const fuelPrice = Number(settings.fuelPrices[vehicle.fuelType]);
  const fuelLitres = distance * consumption / 100;
  const fuelCost = fuelLitres * fuelPrice;
  const maintenance = distance * Number(vehicle.maintenancePerKm || 0);
  const driver = (drivingMinutes + serviceMinutes) / 60 * Number(settings.driverHourlyCost || 0);
  const tolls = settings.includeTolls ? Number(settings.tollCharges || 0) : 0;
  const loading = settings.includeLoading ? Number(settings.loadingCharges || 0) : 0;
  const parking = settings.includeParking ? Number(settings.parkingCharges || 0) : 0;
  const other = settings.includeOther ? Number(settings.otherExpenses || 0) : 0;
  const fixed = settings.includeFixed ? Number(settings.fixedTripCost || 0) : 0;
  const total = fuelCost + maintenance + driver + tolls + loading + parking + other + fixed;
  return {
    distance, drivingMinutes, serviceMinutes, fuelLitres, fuelCost, maintenance, driver,
    tolls, loading, parking, other, fixed, total,
    perDelivery: deliveries > 0 ? total / deliveries : null,
    legs: legs.map(leg => {
      const legFuelLitres = leg.distanceKm * consumption / 100;
      const fuelCostPKR = legFuelLitres * fuelPrice;
      const maintenanceContribution = leg.distanceKm * Number(vehicle.maintenancePerKm || 0);
      const driverContribution = (leg.durationMinutes + (leg.toId === 'start' ? 0 : configuredServiceMinutes)) / 60 * Number(settings.driverHourlyCost || 0);
      return { ...leg, fuelLitres: legFuelLitres, fuelCostPKR, maintenanceContribution, driverContribution, directCostContribution: fuelCostPKR + maintenanceContribution + driverContribution };
    }),
  };
}
function routeCandidateResult(candidate: GoogleRouteCandidate, method: string, provider: string, originAddress: string, destinationAddress: string, warehouseId: string): Result {
  return {
    order: candidate.order.map(id => id === 'start' ? warehouseId : id),
    distance: candidate.distanceKm,
    duration: candidate.durationMinutes,
    cost: candidate.costPKR,
    method,
    provider,
    polyline: candidate.encodedPolyline,
    markers: candidate.markers,
    originAddress,
    destinationAddress,
    legs: candidate.legs || [],
  };
}
function chooseGoogleCandidate(data: GoogleRouteResponse, objective: string, vehicle: VehicleProfile, settings: VehicleSettings, deliveries: number) {
  const candidates = [data.original, data.optimized];
  const costs = candidates.map(route => calculateRouteCosts({ distance: route.distanceKm, duration: route.durationMinutes, legs: route.legs }, vehicle, settings, deliveries).total);
  if (objective === 'shortest') return candidates[0].distanceKm <= candidates[1].distanceKm ? candidates[0] : candidates[1];
  if (objective === 'fastest') return candidates[0].durationMinutes <= candidates[1].durationMinutes ? candidates[0] : candidates[1];
  if (objective === 'lowest-cost') return candidates[costs[0] <= costs[1] ? 0 : 1];
  const distances = candidates.map(route => route.distanceKm), durations = candidates.map(route => route.durationMinutes);
  const normalize = (value: number, values: number[]) => (value - Math.min(...values)) / (Math.max(...values) - Math.min(...values) || 1);
  const scores = candidates.map((route, index) => (normalize(route.distanceKm, distances) + normalize(route.durationMinutes, durations) + normalize(costs[index], costs)) / 3);
  return candidates[scores[0] <= scores[1] ? 0 : 1];
}
function googleCandidateObjective(route: GoogleRouteCandidate, data: GoogleRouteResponse, objective: string, vehicle: VehicleProfile, settings: VehicleSettings, deliveries: number) {
  const candidates = [data.original, data.optimized];
  if (objective === 'shortest') return route.distanceKm;
  if (objective === 'fastest') return route.durationMinutes;
  const costs = candidates.map(candidate => calculateRouteCosts({ distance: candidate.distanceKm, duration: candidate.durationMinutes, legs: candidate.legs }, vehicle, settings, deliveries).total);
  if (objective === 'lowest-cost') return calculateRouteCosts({ distance: route.distanceKm, duration: route.durationMinutes, legs: route.legs }, vehicle, settings, deliveries).total;
  const distances = candidates.map(candidate => candidate.distanceKm), durations = candidates.map(candidate => candidate.durationMinutes);
  const index = route === data.original ? 0 : 1;
  const normalize = (value: number, values: number[]) => (value - Math.min(...values)) / (Math.max(...values) - Math.min(...values) || 1);
  return (normalize(route.distanceKm, distances) + normalize(route.durationMinutes, durations) + normalize(costs[index], costs)) / 3;
}
function readStored<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; }
  catch { return fallback; }
}
function normalizeLocations(value: unknown): Location[] {
  if (!Array.isArray(value)) return seed;
  const normalized = value.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')).map((item, index) => {
    const xValue = Number(item.x ?? item.lat ?? 0), yValue = Number(item.y ?? item.lng ?? 0);
    const x = Number.isFinite(xValue) ? xValue : 0, y = Number.isFinite(yValue) ? yValue : 0;
    return {
      id: typeof item.id === 'string' ? item.id : 'migrated-' + index,
      name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Delivery ' + (index + 1),
      address: typeof item.address === 'string' ? item.address : '',
      x, y, lat: Number.isFinite(Number(item.lat)) ? Number(item.lat) : x,
      lng: Number.isFinite(Number(item.lng)) ? Number(item.lng) : y,
      type: item.type === 'Warehouse' ? 'Warehouse' as const : 'Delivery' as const,
      demand: Number.isFinite(Number(item.demand)) ? Number(item.demand) : 0,
      customer: typeof item.customer === 'string' ? item.customer : '',
      priority: ['Low', 'Normal', 'High', 'Urgent'].includes(String(item.priority)) ? item.priority as Location['priority'] : 'Normal' as const,
      weight: Number.isFinite(Number(item.weight)) ? Number(item.weight) : 0,
      timeWindow: typeof item.timeWindow === 'string' ? item.timeWindow : '09:00–17:00',
    } satisfies Location;
  });
  return normalized.some(item => item.type === 'Warehouse') ? normalized : seed;
}
function decodeGooglePolyline(encoded: string): { lat: number; lng: number }[] {
  const points: { lat: number; lng: number }[] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let result = 0, shift = 0, byte: number;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20 && index < encoded.length);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    result = 0; shift = 0;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20 && index < encoded.length);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
declare global { interface Window { google?: any } }
function GoogleRoadMap({ route }: { route?: Result | null }) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Waiting for a calculated Google Maps route.');
  useEffect(() => {
    let active = true;
    if (!route?.polyline) { setStatus('Calculate a route to display Google Maps road geometry.'); return; }
    const initialize = () => {
      if (!active || !host.current || !window.google?.maps) return;
      try {
        const maps = window.google.maps, path = decodeGooglePolyline(route.polyline || '');
        if (!path.length) { setStatus('Google returned no route geometry.'); return; }
        const map = new maps.Map(host.current, { center: path[0], zoom: 12, mapTypeId: 'roadmap', streetViewControl: false, mapTypeControl: false, fullscreenControl: true });
        new maps.Polyline({ path, geodesic: true, strokeColor: '#16B8A6', strokeOpacity: 0.95, strokeWeight: 5, map });
        const bounds = new maps.LatLngBounds();
        path.forEach(point => bounds.extend(point));
        (route.markers || []).forEach((marker, index) => {
          if (!Number.isFinite(marker.lat) || !Number.isFinite(marker.lng)) return;
          const position = { lat: marker.lat, lng: marker.lng }; bounds.extend(position);
          new maps.Marker({ position, map, title: marker.name, label: marker.type === 'Warehouse' ? 'W' : String(index) });
        });
        map.fitBounds(bounds, 48);
        setStatus('Google Maps road route · geometry and stop markers loaded.');
      } catch { setStatus('Google Maps could not render. Check the browser key and Maps JavaScript API.'); }
    };
    const load = async () => {
      try {
        const response = await api.get('/api/google/maps-config');
        const config = response.data as { configured?: boolean; browserKey?: string };
        if (!config.configured || !config.browserKey) { setStatus('Google Maps browser key is not configured yet.'); return; }
        if (window.google?.maps) { initialize(); return; }
        let script = document.querySelector<HTMLScriptElement>('script[data-smartroute-google]');
        if (!script) {
          script = document.createElement('script'); script.dataset.smartrouteGoogle = 'true';
          script.async = true; script.defer = true;
          script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(config.browserKey) + '&v=weekly';
          document.head.appendChild(script);
        }
        script.addEventListener('load', initialize, { once: true });
        script.addEventListener('error', () => { if (active) setStatus('Google Maps JavaScript API failed to load. Verify key restrictions and API enablement.'); }, { once: true });
      } catch { setStatus('Unable to load Google Maps configuration from the application backend.'); }
    };
    void load();
    return () => { active = false; };
  }, [route?.polyline, route?.markers]);
  return <div className="google-map-wrap"><div ref={host} className="google-road-map" /><div className="map-status">{status}</div></div>;
}

function heuristic(points: Location[], rate = 92, speed = 28, trafficMultiplier = 1, handling = 35): Result {
  const hub = points.find(p => p.type === 'Warehouse') || points[0],
    rest = points.filter(p => p.id !== hub.id),
    order = [hub.id];
  let current = hub,
    total = 0;
  while (rest.length) {
    let best = 0;
    for (let i = 1; i < rest.length; i++)
      if (dist(current, rest[i]) < dist(current, rest[best])) best = i;
    const next = rest.splice(best, 1)[0];
    total += dist(current, next);
    order.push(next.id);
    current = next;
  }
  if (order.length > 1) total += dist(current, hub);
  return {
    order,
    distance: +total.toFixed(3),
    duration: +((total / speed) * 60 * trafficMultiplier + points.filter(p => p.type === 'Delivery').length * 7).toFixed(1),
    cost: +(total * rate * trafficMultiplier + points.filter(p => p.type === 'Delivery').length * handling).toFixed(2),
    method: 'Nearest-neighbour heuristic',
  };
}
type CalcModel = 'cost' | 'traffic' | 'demand' | 'fuel';
type CalcParams = { a: number; b: number; c: number; d: number };
type CalcPoint = { x: number; y: number; t: number };
type Derivatives = { value: number; dx: number; dy: number; dt: number; numerical: { dx: number; dy: number; dt: number } };
const calcDefaults: Record<CalcModel, CalcParams> = {
  cost: { a: 1.2, b: 0.8, c: 2, d: 0.35 },
  traffic: { a: 4, b: 3, c: 0.25, d: 1.5 },
  demand: { a: 18, b: 12, c: 0.08, d: 1 },
  fuel: { a: 2.4, b: 0.6, c: 0.12, d: 1 },
};
const calcMeta: Record<CalcModel, { label: string; formula: string; units: string; description: string }> = {
  cost: { label: 'Delivery cost density', formula: 'F(x,y,t) = a x² + b y² + c t + d x y', units: 'PKR / km²', description: 'Quadratic spatial cost with a time-dependent component.' },
  traffic: { label: 'Traffic intensity', formula: 'F(x,y,t) = a sin(x/2) + b cos(y/2) + c t + d sin(xy/8)', units: 'relative intensity index', description: 'Smooth spatial traffic field with a time trend and interaction term.' },
  demand: { label: 'Delivery demand density', formula: 'F(x,y,t) = a exp(-((x-d)²+(y-c)²)/b) (1 + 0.08t)', units: 'packages / km²', description: 'Gaussian demand concentration around a configurable service centre.' },
  fuel: { label: 'Fuel consumption density', formula: 'F(x,y,t) = a √(x²+y²+1) + b t + c x y', units: 'litres / km²', description: 'Radial travel burden, temporal consumption and cross-location interaction.' },
};
function calcValue(model: CalcModel, p: CalcParams, q: CalcPoint): number {
  const { x, y, t } = q;
  if (model === 'cost') return p.a*x*x + p.b*y*y + p.c*t + p.d*x*y;
  if (model === 'traffic') return p.a*Math.sin(x/2) + p.b*Math.cos(y/2) + p.c*t + p.d*Math.sin(x*y/8);
  if (model === 'demand') return p.a*Math.exp(-((x-p.d)**2+(y-p.c)**2)/Math.max(p.b, 0.001))*(1+0.08*t);
  return p.a*Math.sqrt(x*x+y*y+1) + p.b*t + p.c*x*y;
}
function calcAnalytical(model: CalcModel, p: CalcParams, q: CalcPoint) {
  const { x, y, t } = q;
  if (model === 'cost') return { dx: 2*p.a*x+p.d*y, dy: 2*p.b*y+p.d*x, dt: p.c };
  if (model === 'traffic') {
    const c = Math.cos(x*y/8);
    return { dx: p.a*0.5*Math.cos(x/2)+p.d*y/8*c, dy: -p.b*0.5*Math.sin(y/2)+p.d*x/8*c, dt: p.c };
  }
  if (model === 'demand') {
    const spread = Math.max(p.b, 0.001), base = p.a*Math.exp(-((x-p.d)**2+(y-p.c)**2)/spread), value = base*(1+0.08*t);
    return { dx: value*(-2*(x-p.d)/spread), dy: value*(-2*(y-p.c)/spread), dt: base*0.08 };
  }
  const radius = Math.sqrt(x*x+y*y+1);
  return { dx: p.a*x/radius+p.c*y, dy: p.a*y/radius+p.c*x, dt: p.b };
}
function calcDerivatives(model: CalcModel, p: CalcParams, q: CalcPoint): Derivatives {
  const h = 0.0001, value = calcValue(model,p,q), analytical = calcAnalytical(model,p,q);
  const along = (key: 'x'|'y'|'t') => {
    const plus = { ...q, [key]: q[key]+h }, minus = { ...q, [key]: q[key]-h };
    return (calcValue(model,p,plus)-calcValue(model,p,minus))/(2*h);
  };
  return { value, ...analytical, numerical: { dx: along('x'), dy: along('y'), dt: along('t') } };
}
function CalculusLab() {
  const [model,setModel] = useState<CalcModel>('cost');
  const [params,setParams] = useState<CalcParams>(calcDefaults.cost);
  const [point,setPoint] = useState<CalcPoint>({x:2,y:1.5,t:3});
  const [direction,setDirection] = useState({x:1,y:1});
  const [rotation,setRotation] = useState(38);
  const [tilt,setTilt] = useState(32);
  const [zoom,setZoom] = useState(1);
  const [showVectors,setShowVectors] = useState(true);
  const [showContours,setShowContours] = useState(true);
  const [error,setError] = useState('');
  const meta = calcMeta[model];
  const derivatives = useMemo(() => calcDerivatives(model,params,point),[model,params,point]);
  const magnitude = Math.hypot(derivatives.dx,derivatives.dy);
  const directionMagnitude = Math.hypot(direction.x,direction.y);
  const ux = directionMagnitude ? direction.x/directionMagnitude : 0;
  const uy = directionMagnitude ? direction.y/directionMagnitude : 0;
  const directional = derivatives.dx*ux+derivatives.dy*uy;
  useEffect(() => {
    try {
      localStorage.setItem('sr.math.calculus', JSON.stringify({
        model, formula: meta.formula, params, point, value: derivatives.value,
        partials: { x: derivatives.dx, y: derivatives.dy, t: derivatives.dt },
        gradient: { x: derivatives.dx, y: derivatives.dy, magnitude },
        direction: { x: ux, y: uy }, directional
      }));
    } catch { /* browser storage may be unavailable */ }
  }, [model, meta.formula, params, point, derivatives, magnitude, ux, uy, directional]);
  const changeModel = (next: CalcModel) => { setModel(next); setParams(calcDefaults[next]); setError(''); };
  const updatePoint = (key: keyof CalcPoint,value: string) => {
    const n = Number(value);
    if (!Number.isFinite(n) || Math.abs(n)>100) { setError('Coordinates and time must be finite and within ±100.'); return; }
    setError(''); setPoint(old=>({...old,[key]:n}));
  };
  const updateParam = (key: keyof CalcParams,value: string) => {
    const n = Number(value);
    if (!Number.isFinite(n) || Math.abs(n)>1000 || (key==='b' && model==='demand' && n<=0)) { setError(model==='demand' && key==='b' ? 'Demand spread b must be positive.' : 'Parameters must be finite and within ±1000.'); return; }
    setError(''); setParams(old=>({...old,[key]:n}));
  };
  const fmtN = (n:number) => Number.isFinite(n) ? n.toFixed(5) : '—';
  const range = 5, samples = 16;
  const values = useMemo(() => Array.from({length:samples+1},(_,i)=>Array.from({length:samples+1},(_,j)=>calcValue(model,params,{x:-range+2*range*j/samples,y:-range+2*range*i/samples,t:point.t}))),[model,params,point.t]);
  const flat = values.flat(), low=Math.min(...flat), high=Math.max(...flat);
  const project = (x:number,y:number,z:number) => {
    const angle=rotation*Math.PI/180, rX=x*Math.cos(angle)-y*Math.sin(angle), rY=x*Math.sin(angle)+y*Math.cos(angle);
    const zz=(z-(low+high)/2)/(Math.max(high-low,0.001))*4;
    return {x:190+(rX*0.72)*zoom*22,y:145+(rY*0.38-zz*Math.cos(tilt*Math.PI/180))*zoom*22};
  };
  const surfaceLines = Array.from({length:samples+1},(_,i)=>{
    const pts=Array.from({length:samples+1},(_,j)=>{const x=-range+2*range*j/samples,y=-range+2*range*i/samples;return project(x,y,values[i][j]);});
    return pts.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
  });
  const contourCells = values.slice(0,samples).flatMap((row,i)=>row.slice(0,samples).map((v,j)=>{
    const normalized=(v-low)/(high-low||1), hue=185-145*normalized;
    return <rect key={i+'-'+j} x={30+j*22} y={20+i*22} width="22.5" height="22.5" fill={'hsl('+hue+',62%, '+(30+normalized*20)+'%)'} opacity="0.86" />;
  }));
  const arrows = Array.from({length:5},(_,i)=>Array.from({length:5},(_,j)=>{
    const x=-4+j*2,y=-4+i*2,g=calcAnalytical(model,params,{x,y,t:point.t}),m=Math.hypot(g.dx,g.dy)||1;
    return {x:30+(j+0.5)*70,y:20+(i+0.5)*70,dx:g.dx/m*13,dy:-g.dy/m*13};
  })).flat();
  const xFormula = model==='cost' ? '∂F/∂x = 2ax + dy' : model==='traffic' ? '∂F/∂x = (a/2)cos(x/2) + (dy/8)cos(xy/8)' : model==='demand' ? '∂F/∂x = F · [-2(x-d)/b]' : '∂F/∂x = ax/√(x²+y²+1) + cy';
  const yFormula = model==='cost' ? '∂F/∂y = 2by + dx' : model==='traffic' ? '∂F/∂y = -(b/2)sin(y/2) + (dx/8)cos(xy/8)' : model==='demand' ? '∂F/∂y = F · [-2(y-c)/b]' : '∂F/∂y = ay/√(x²+y²+1) + cx';
  const tFormula = model==='cost' ? '∂F/∂t = c' : model==='traffic' ? '∂F/∂t = c' : model==='demand' ? '∂F/∂t = 0.08a exp(-r²/b)' : '∂F/∂t = b';
  return (
    <>
      <div className="math-hero calc-hero"><div><span>CALCULUS LABORATORY / MULTIVARIABLE ANALYSIS</span><h2>Explore a time-dependent mathematical field.</h2><p>Evaluate analytical partial derivatives, verify them with central finite differences, and inspect gradients on linked contour and 3D surface plots. All calculations run deterministically in the TypeScript mathematics layer.</p></div><strong>F(x, y, t)</strong></div>
      <div className="dashboard-grid calc-layout">
        <section className="panel"><div className="eyebrow">01 / FUNCTION MODEL</div><h2>Choose a logistics field</h2>
          <label className="setting">Function<select value={model} onChange={e=>changeModel(e.target.value as CalcModel)}>{(Object.keys(calcMeta) as CalcModel[]).map(k=><option key={k} value={k}>{calcMeta[k].label}</option>)}</select></label>
          <p className="muted">{meta.description}</p><div className="formula-box">{meta.formula}</div>
          <div className="calc-params">{(['a','b','c','d'] as (keyof CalcParams)[]).map(k=><label key={k}>{k.toUpperCase()}<input type="number" step="0.1" value={params[k]} onChange={e=>updateParam(k,e.target.value)} /></label>)}</div>
          <div className="eyebrow calc-subhead">02 / EVALUATION POINT</div>
          <div className="calc-params">{(['x','y','t'] as (keyof CalcPoint)[]).map(k=><label key={k}>{k.toUpperCase()} {k==='t'?'TIME':'COORDINATE'}<input type="number" step="0.1" value={point[k]} onChange={e=>updatePoint(k,e.target.value)} /></label>)}</div>
          <small className="muted">The surface and contour plots use the selected time t. Spatial plot domain: x,y ∈ [−5,5].</small>
          {error && <div className="calc-error"><AlertCircle size={14}/>{error}</div>}
        </section>
        <section className="panel"><div className="eyebrow">03 / FUNCTION VALUE</div><h2>At selected coordinate</h2><div className="calc-value">{fmtN(derivatives.value)} <small>{meta.units}</small></div>
          <div className="road"><span>Coordinates (x, y, t)</span><b>({point.x}, {point.y}, {point.t})</b></div>
          <div className="road"><span>Analytical ∂F/∂x</span><b>{fmtN(derivatives.dx)}</b></div><div className="road"><span>Analytical ∂F/∂y</span><b>{fmtN(derivatives.dy)}</b></div><div className="road"><span>Analytical ∂F/∂t</span><b>{fmtN(derivatives.dt)}</b></div>
          <div className="info">Units: function units per km for x and y, and per time unit for t. Time is independent of the spatial gradient.</div>
        </section>
      </div>
      <section className="panel"><div className="eyebrow">04 / PARTIAL DERIVATIVES</div><h2>Analytical derivatives with numerical verification</h2>
        {[['x',xFormula,derivatives.dx,derivatives.numerical.dx],['y',yFormula,derivatives.dy,derivatives.numerical.dy],['t',tFormula,derivatives.dt,derivatives.numerical.dt]].map(([axis,formula,analytic,numeric])=><div className="derivative-row" key={String(axis)}><div><b>{String(formula)}</b><small>Central difference: [F(q+h eᵢ) − F(q−h eᵢ)] / 2h, h = 0.0001</small></div><div><span>Analytical <b>{fmtN(Number(analytic))}</b></span><span>Numerical <b>{fmtN(Number(numeric))}</b></span><span className="match">Δ {fmtN(Math.abs(Number(analytic)-Number(numeric)))}</span></div></div>)}
        <div className="info">The analytical expression is differentiated from the selected model. The central finite-difference approximation is independently evaluated and shown beside it.</div>
      </section>
      <div className="dashboard-grid"><section className="panel"><div className="eyebrow">05 / GRADIENT</div><h2>Spatial rate of change</h2><div className="calc-value">∇F = ({fmtN(derivatives.dx)}, {fmtN(derivatives.dy)})</div>
        <div className="road"><span>Gradient magnitude ‖∇F‖</span><b>{fmtN(magnitude)}</b></div><div className="road"><span>Steepest increase</span><b>({magnitude?fmtN(derivatives.dx/magnitude):'0'}, {magnitude?fmtN(derivatives.dy/magnitude):'0'})</b></div><div className="road"><span>Steepest decrease</span><b>({magnitude?fmtN(-derivatives.dx/magnitude):'0'}, {magnitude?fmtN(-derivatives.dy/magnitude):'0'})</b></div>
        <div className="eyebrow calc-subhead">DIRECTIONAL DERIVATIVE</div><div className="calc-params"><label>Direction x<input type="number" value={direction.x} step="0.1" onChange={e=>setDirection(v=>({...v,x:Number(e.target.value)}))}/></label><label>Direction y<input type="number" value={direction.y} step="0.1" onChange={e=>setDirection(v=>({...v,y:Number(e.target.value)}))}/></label></div>
        <div className="formula-box">u = v / ‖v‖ = ({fmtN(ux)}, {fmtN(uy)})</div><div className="formula-box">DᵤF = ∇F · u = Fₓuₓ + Fᵧuᵧ</div><div className="calc-value">{directionMagnitude?fmtN(directional):'Direction vector must be non-zero'}</div>
        <small className="muted">Substitution: ({fmtN(derivatives.dx)} × {fmtN(ux)}) + ({fmtN(derivatives.dy)} × {fmtN(uy)}) = {directionMagnitude?fmtN(directional):'undefined'}.</small>
      </section>
      <section className="panel"><div className="eyebrow">06 / CONTOUR + GRADIENT FIELD</div><h2>Spatial contour map</h2><div className="plot-legend"><span>LOW</span><i/><span>HIGH</span></div><svg className="contour-plot" viewBox="0 0 400 400" role="img" aria-label="Contour-style heatmap with gradient vectors">{contourCells}{showContours && Array.from({length:5},(_,i)=><path key={i} d={'M 30 '+(65+i*65)+' Q 170 '+(20+i*65)+' 370 '+(65+i*65)} fill="none" stroke="#e4f5f5" strokeOpacity=".28" strokeDasharray="4 4"/>)}{showVectors && arrows.map((a,i)=><line key={i} x1={a.x} y1={a.y} x2={a.x+a.dx} y2={a.y+a.dy} stroke="#f8c46b" strokeWidth="2" markerEnd="url(#calcArrow)"/>)}<defs><marker id="calcArrow" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6" fill="#f8c46b"/></marker></defs><circle cx={30+(point.x+5)*34} cy={20+(5-point.y)*34} r="6" fill="#fff" stroke="#111820" strokeWidth="2"/></svg>
        <div className="plot-controls"><label><input type="checkbox" checked={showContours} onChange={e=>setShowContours(e.target.checked)}/> Contour lines</label><label><input type="checkbox" checked={showVectors} onChange={e=>setShowVectors(e.target.checked)}/> Gradient vectors</label></div><small className="muted">Heatmap samples the current F(x,y,t) over [−5,5]². Arrows show normalized ∇F directions; white marker is the selected point.</small>
      </section></div>
      <section className="panel"><div className="eyebrow">07 / INTERACTIVE 3D SURFACE</div><h2>Rotate, tilt and zoom the function surface</h2><div className="surface-controls"><label>Rotation {rotation}°<input type="range" min="0" max="360" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label><label>Tilt {tilt}°<input type="range" min="10" max="70" value={tilt} onChange={e=>setTilt(Number(e.target.value))}/></label><label>Zoom {zoom.toFixed(1)}×<input type="range" min="0.6" max="1.8" step="0.1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div>
        <svg className="surface-plot" viewBox="0 0 380 300" role="img" aria-label="Interactive projected three-dimensional surface">{surfaceLines.map((line,i)=><polyline key={'r'+i} points={line} fill="none" stroke="#35c9bd" strokeOpacity={0.72} strokeWidth="1"/>)}{Array.from({length:samples+1},(_,j)=><polyline key={'c'+j} points={Array.from({length:samples+1},(_,i)=>{const x=-range+2*range*j/samples,y=-range+2*range*i/samples,p=project(x,y,values[i][j]);return p.x.toFixed(1)+','+p.y.toFixed(1);}).join(' ')} fill="none" stroke="#49b7df" strokeOpacity=".35" strokeWidth=".7"/>)}<circle cx={project(point.x,point.y,derivatives.value).x} cy={project(point.x,point.y,derivatives.value).y} r="5" fill="#f5a623" stroke="#fff"/></svg>
        <div className="info">3D surface is an interactive SVG mesh projection with adjustable azimuth, tilt and zoom. Drag-free controls update the projection; use the coordinate inputs above to inspect a point. Surface z = F(x,y,t).</div>
      </section>
      <section className="panel"><div className="eyebrow">08 / WORKED SUBSTITUTION</div><h2>Calculation steps</h2><div className="calc-steps"><p><b>1. Define the function</b><code>{meta.formula}</code></p><p><b>2. Substitute parameters</b><code>a={params.a}, b={params.b}, c={params.c}, d={params.d}; x={point.x}, y={point.y}, t={point.t}</code></p><p><b>3. Evaluate the function</b><code>F({point.x},{point.y},{point.t}) = {fmtN(derivatives.value)} {meta.units}</code></p><p><b>4. Differentiate analytically</b><code>{xFormula}; {yFormula}; {tFormula}</code></p><p><b>5. Verify numerically</b><code>Central difference h=0.0001 gives Fₓ={fmtN(derivatives.numerical.dx)}, Fᵧ={fmtN(derivatives.numerical.dy)}, Fₜ={fmtN(derivatives.numerical.dt)}.</code></p><p><b>6. Directional derivative</b><code>DᵤF = ∇F·u = {fmtN(derivatives.dx)}({fmtN(ux)}) + {fmtN(derivatives.dy)}({fmtN(uy)}) = {directionMagnitude?fmtN(directional):'undefined'}.</code></p></div></section>
    </>
  );
}

type IntegralModel = 'linear' | 'cost' | 'traffic';
type IntegralMethod = 'midpoint' | 'trapezoid' | 'simpson';
type IntegralBounds = { x0:number; x1:number; y0:number; y1:number };
const integralDefaults: Record<IntegralModel,{label:string;formula:string;units:string;fn:(x:number,y:number,p:number[])=>number}> = {
  linear:{label:'Verification: f(x,y) = x + y',formula:'f(x,y) = x + y',units:'function-units · area-units',fn:(x,y)=>x+y},
  cost:{label:'Delivery cost density',formula:'C(x,y) = a + bx + cy + dxy',units:'PKR / km²',fn:(x,y,p)=>p[0]+p[1]*x+p[2]*y+p[3]*x*y},
  traffic:{label:'Traffic density',formula:'T(x,y) = a + b sin(x) + c cos(y) + dxy',units:'traffic-index / km²',fn:(x,y,p)=>p[0]+p[1]*Math.sin(x)+p[2]*Math.cos(y)+p[3]*x*y},
};
function integrate1D(fn:(v:number)=>number,a:number,b:number,n:number,method:IntegralMethod):number {
  if (n<1 || b===a) return 0;
  const h=(b-a)/n;
  if(method==='midpoint'){let s=0;for(let i=0;i<n;i++)s+=fn(a+(i+.5)*h);return s*h;}
  if(method==='trapezoid'){let s=(fn(a)+fn(b))/2;for(let i=1;i<n;i++)s+=fn(a+i*h);return s*h;}
  const evenN=n%2===0?n:n+1, step=(b-a)/evenN;
  let s=fn(a)+fn(b);
  for(let i=1;i<evenN;i++)s+=(i%2===0?2:4)*fn(a+i*step);
  return s*step/3;
}
function doubleIntegral(fn:(x:number,y:number)=>number,b:IntegralBounds,n:number,method:IntegralMethod,region:'rectangle'|'triangle'):number {
  const inner=(x:number)=> {
    const fraction=(x-b.x0)/(b.x1-b.x0||1);
    const upper=region==='triangle'?b.y0+(b.y1-b.y0)*fraction:b.y1;
    return integrate1D(y=>fn(x,y),b.y0,upper,n,method);
  };
  return integrate1D(inner,b.x0,b.x1,n,method);
}
function DoubleIntegralLab() {
  const [model,setModel]=useState<IntegralModel>('cost');
  const [method,setMethod]=useState<IntegralMethod>('simpson');
  const [region,setRegion]=useState<'rectangle'|'triangle'>('rectangle');
  const [bounds,setBounds]=useState<IntegralBounds>({x0:0,x1:2,y0:0,y1:3});
  const [params,setParams]=useState([12,2.5,1.8,.4]);
  const [resolution,setResolution]=useState(16);
  const [error,setError]=useState('');
  const [showPartitions,setShowPartitions]=useState(true);
  const [showContours,setShowContours]=useState(true);
  const [angle,setAngle]=useState(35);
  const [zoom,setZoom]=useState(1);
  const safeModel: IntegralModel = Object.prototype.hasOwnProperty.call(integralDefaults, model) ? model : 'cost';
  const meta=integralDefaults[safeModel] || integralDefaults.cost, fn=meta.fn;
  const safeParams = Array.isArray(params) && params.length >= 4 && params.every(Number.isFinite) ? params : [0,0,0,0];
  const valid= bounds.x1>bounds.x0 && bounds.y1>bounds.y0 && [bounds.x0,bounds.x1,bounds.y0,bounds.y1,...params].every(Number.isFinite);
  const safeN=method==='simpson'&&resolution%2?resolution+1:resolution;
  const result=useMemo(()=>{try{return valid?doubleIntegral(fn,bounds,safeN,method,region):NaN;}catch{return NaN;}},[fn,bounds,safeN,method,region,valid]);
  const coarse=useMemo(()=>{try{return valid?doubleIntegral(fn,bounds,Math.max(2,Math.floor(safeN/2)),method,region):NaN;}catch{return NaN;}},[fn,bounds,safeN,method,region,valid]);
  const fine=useMemo(()=>{try{return valid?doubleIntegral(fn,bounds,safeN*2,method,region):NaN;}catch{return NaN;}},[fn,bounds,safeN,method,region,valid]);
  const errorEstimate=Math.abs(fine-result)/(method==='simpson'?15:3);
  const exact=safeModel==='linear'&&region==='rectangle'?((bounds.x1**2-bounds.x0**2)/2)*(bounds.y1-bounds.y0)+(bounds.x1-bounds.x0)*(bounds.y1**2-bounds.y0**2)/2:null;
  useEffect(() => {
    if (!valid || !Number.isFinite(result)) return;
    try {
      localStorage.setItem('sr.math.double', JSON.stringify({
        model: safeModel, formula: meta.formula, region, bounds, method, resolution: safeN,
        result, refined: fine, errorEstimate, exact,
        absoluteError: exact === null ? null : Math.abs(result - exact),
        units: meta.units
      }));
    } catch { /* browser storage may be unavailable */ }
  }, [valid, result, fine, errorEstimate, exact, model, meta.formula, region, bounds, method, safeN, meta.units]);
  const fmtI=(n:number)=>Number.isFinite(n)?n.toFixed(6):'—';
  const updateBound=(k:keyof IntegralBounds,v:string)=>{const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>1000){setError('Bounds must be finite and within ±1000.');return;}setError('');setBounds(o=>({...o,[k]:n}));};
  const updateParam=(i:number,v:string)=>{const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>10000){setError('Coefficients must be finite and within ±10000.');return;}setError('');setParams(o=>o.map((x,j)=>j===i?n:x));};
  const nViz=10, grid=Array.from({length:nViz+1},(_,i)=>Array.from({length:nViz+1},(_,j)=>{
    const x=bounds.x0+(bounds.x1-bounds.x0)*j/nViz,y=bounds.y0+(bounds.y1-bounds.y0)*i/nViz;
    let z=NaN; try { z=fn(x,y,safeParams); } catch { z=0; } return {x,y,z:Number.isFinite(z)?z:0,inside:region==='rectangle'||i<=j};
  }));
  const zs=grid.flat().map(p=>p.z),zMin=Math.min(...zs),zMax=Math.max(...zs);
  const project=(x:number,y:number,z:number)=>{const a=angle*Math.PI/180,rx=(x-bounds.x0)*Math.cos(a)-(y-bounds.y0)*Math.sin(a),ry=(x-bounds.x0)*Math.sin(a)+(y-bounds.y0)*Math.cos(a);return {x:190+rx*zoom*20,y:190+ry*zoom*12-(z-(zMin+zMax)/2)/(Math.max(zMax-zMin,.001))*85*zoom};};
  const surfaceRows=grid.map((row,i)=>row.map(p=>{const q=project(p.x,p.y,p.z);return q.x.toFixed(1)+','+q.y.toFixed(1)}).join(' '));
  const tiles=grid.slice(0,nViz).flatMap((row,i)=>row.slice(0,nViz).filter(p=>region==='rectangle'||i<=Math.min(nViz-1,Math.floor((p.x-bounds.x0)/(bounds.x1-bounds.x0)*nViz))).map((p,j)=>{
    const x=bounds.x0+(bounds.x1-bounds.x0)*(j+(i*0))/nViz;
    const v=(p.z-zMin)/(zMax-zMin||1);
    return <rect key={i+'-'+j} x={24+j*31} y={24+i*31} width="31" height="31" fill={'hsl('+(185-145*v)+',58%,'+(32+v*17)+'%)'} opacity=".88"/>;
  }));
  return <>
    <div className="math-hero"><div><span>NUMERICAL ANALYSIS / MULTIVARIABLE CALCULUS</span><h2>Double integral calculator</h2><p>Accumulate a spatial density over a selected delivery region using composite midpoint, trapezoidal or two-dimensional Simpson integration. All estimates are computed from the displayed function and bounds.</p></div><strong>∬R f(x,y) dA</strong></div>
    <div className="dashboard-grid calc-layout">
      <section className="panel"><div className="eyebrow">01 / INTEGRAND</div><h2>Select density function</h2>
        <label className="setting">Function model<select value={model} onChange={e=>{const m=e.target.value as IntegralModel;setModel(m);setParams(m==='cost'?[12,2.5,1.8,.4]:m==='traffic'?[4,1.2,.8,.06]:[0,0,0,0]);}}>{Object.entries(integralDefaults).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
        <div className="formula-box">{meta.formula}</div><p className="muted">{model==='cost'?'Accumulated cost over the region, with density in PKR per square kilometre.':model==='traffic'?'Integrated traffic-index density; this is a regional model measure, not live traffic volume.':'Known-answer verification model used to validate numerical integration.'}</p>
        {model!=='linear'&&<div className="calc-params">{['a','b','c','d'].map((k,i)=><label key={k}>{k.toUpperCase()}<input type="number" step=".1" value={params[i]} onChange={e=>updateParam(i,e.target.value)}/></label>)}</div>}
        <div className="eyebrow calc-subhead">02 / REGION</div>
        <label className="setting">Region type<select value={region} onChange={e=>setRegion(e.target.value as 'rectangle'|'triangle')}><option value="rectangle">Rectangle (Cartesian)</option><option value="triangle">Triangle (y bounded by a line)</option></select></label>
        <div className="calc-params">{(['x0','x1','y0','y1'] as (keyof IntegralBounds)[]).map(k=><label key={k}>{k.toUpperCase()}<input type="number" step=".1" value={bounds[k]} onChange={e=>updateBound(k,e.target.value)}/></label>)}</div>
        <div className="info">{region==='rectangle'?'x₀ ≤ x ≤ x₁; y₀ ≤ y ≤ y₁.':'x₀ ≤ x ≤ x₁; y₀ ≤ y ≤ y₀ + (y₁−y₀)(x−x₀)/(x₁−x₀).'}</div>
        <div className="eyebrow calc-subhead">03 / NUMERICAL METHOD</div>
        <label className="setting">Integration method<select value={method} onChange={e=>setMethod(e.target.value as IntegralMethod)}><option value="midpoint">Composite midpoint</option><option value="trapezoid">Composite trapezoidal</option><option value="simpson">2D composite Simpson (even subdivisions)</option></select></label>
        <label className="setting">Subdivisions per axis<select value={resolution} onChange={e=>setResolution(Number(e.target.value))}>{[4,8,16,32,64].map(n=><option key={n} value={n}>{n} × {n}</option>)}</select></label>
        <small className="muted">Simpson uses {safeN} even subdivisions per axis. Convergence is estimated by comparing this grid with a doubled grid.</small>
        {error&&<div className="calc-error"><AlertCircle size={14}/>{error}</div>}
        {!valid&&<div className="calc-error">Invalid region: require x₁ &gt; x₀ and y₁ &gt; y₀.</div>}
      </section>
      <section className="panel"><div className="eyebrow">04 / INTEGRAL RESULT</div><h2>Accumulated regional measure</h2>
        <div className="calc-value">{fmtI(result)}<small>{model==='cost'?'PKR (estimated total delivery cost)':model==='traffic'?'integrated traffic-index units': 'integrand-units × area-units'}</small></div>
        <div className="road"><span>Numerical method</span><b>{method==='simpson'?'2D Simpson':method==='midpoint'?'Midpoint':'Trapezoidal'}</b></div>
        <div className="road"><span>Grid resolution</span><b>{safeN} × {safeN}</b></div>
        <div className="road"><span>Estimated absolute error</span><b>{fmtI(errorEstimate)}</b></div>
        <div className="road"><span>Coarse / current / refined</span><b>{fmtI(coarse)} / {fmtI(result)} / {fmtI(fine)}</b></div>
        {exact!==null&&<div className="info">Analytical verification: exact integral = {fmtI(exact)}; numerical absolute difference = {fmtI(Math.abs(result-exact))}.</div>}
        <div className="formula-box">I ≈ {fmtI(result)}; error ≈ |I₂ₙ − Iₙ| / {method==='simpson'?'15':'3'} = {fmtI(errorEstimate)}.</div>
        <div className="plot-controls"><label><input type="checkbox" checked={showPartitions} onChange={e=>setShowPartitions(e.target.checked)}/> Integration partitions</label><label><input type="checkbox" checked={showContours} onChange={e=>setShowContours(e.target.checked)}/> Contour shading</label></div>
      </section>
    </div>
    <div className="dashboard-grid"><section className="panel"><div className="eyebrow">05 / SURFACE VISUALIZATION</div><h2>f(x,y) above the integration region</h2>
      <div className="surface-controls"><label>Azimuth {angle}°<input type="range" min="0" max="360" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label><label>Zoom {zoom.toFixed(1)}×<input type="range" min=".6" max="1.6" step=".1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div>
      <svg className="surface-plot integral-surface" viewBox="0 0 380 300" role="img" aria-label="Three-dimensional function surface over integration region">
        {showContours&&grid.slice(0,nViz).map((row,i)=>row.slice(0,nViz).map((p,j)=>{const q=project(p.x,p.y,p.z);return <circle key={'shade'+i+'-'+j} cx={q.x} cy={q.y} r={showPartitions?2.8:4} fill={p.inside?'#16b8a6':'#8493a3'} opacity={p.inside?.55:.18}/>;}))}
        {surfaceRows.map((pts,i)=><polyline key={'r'+i} points={pts} fill="none" stroke="#35c9bd" strokeWidth="1.2" strokeOpacity=".75"/>)}
        {Array.from({length:nViz+1},(_,j)=><polyline key={'c'+j} points={grid.map(row=>{const q=project(row[j].x,row[j].y,row[j].z);return q.x.toFixed(1)+','+q.y.toFixed(1)}).join(' ')} fill="none" stroke="#49b7df" strokeOpacity=".45" strokeWidth=".8"/>)}
        {showPartitions&&grid.slice(0,nViz).flatMap((row,i)=>row.slice(0,nViz).filter((p,j)=>region==='rectangle'||j>=i).map((p,j)=>{const q=project(p.x,p.y,0);return <line key={'v'+i+'-'+j} x1={q.x} y1={q.y} x2={q.x} y2={project(p.x,p.y,p.z).y} stroke="#f5a623" strokeOpacity=".28"/>;}))}
      </svg>
      <small className="muted">The mesh depicts z=f(x,y). Amber verticals indicate height above z=0; teal points mark sampled cells. This is a coordinate-based mathematical surface, not a geographic street map.</small>
    </section>
    <section className="panel"><div className="eyebrow">06 / CONTOUR + PARTITIONS</div><h2>Integration region and sampled density</h2>
      <svg className="contour-plot" viewBox="0 0 400 400" role="img" aria-label="Contour heatmap and numerical integration partitions">{tiles}{showPartitions&&Array.from({length:nViz+1},(_,i)=><g key={i}><line x1={24+i*31} y1="24" x2={24+i*31} y2="334" stroke="#e5f7f5" strokeOpacity=".38"/><line x1="24" y1={24+i*31} x2="334" y2={24+i*31} stroke="#e5f7f5" strokeOpacity=".38"/></g>)}<path d={region==='rectangle'?'M24 24 H334 V334 H24 Z':'M24 24 L334 334 H24 Z'} fill="none" stroke="#f5a623" strokeWidth="3"/></svg>
      <small className="muted">Color indicates relative sampled function value. Amber outline shows the selected integration region; grid lines represent numerical cells.</small>
    </section></div>
    <section className="panel"><div className="eyebrow">07 / ITERATED INTEGRAL & WORKED SOLUTION</div><h2>Step-by-step mathematical setup</h2>
      <div className="calc-steps"><p><b>1. Given function</b><code>{meta.formula}</code></p><p><b>2. Integration region</b><code>{region==='rectangle'?'R = [x₀,x₁] × [y₀,y₁]':'x₀ ≤ x ≤ x₁, y₀ ≤ y ≤ y₀ + (y₁−y₀)(x−x₀)/(x₁−x₀)'}</code></p><p><b>3. Integration limits</b><code>x: {bounds.x0} → {bounds.x1}; y: {bounds.y0} → {region==='rectangle'?bounds.y1:'y₀ + (y₁−y₀)(x−x₀)/(x₁−x₀)'}</code></p><p><b>4. Iterated integral</b><code>∫[{bounds.x0},{bounds.x1}] ∫[{bounds.y0}, {region==='rectangle'?bounds.y1:'yupper(x)'}] {meta.formula} dy dx</code></p><p><b>5. Numerical calculation</b><code>{method} rule with n={safeN}; Iₙ={fmtI(result)}; refined I₂ₙ={fmtI(fine)}; estimated error={fmtI(errorEstimate)}.</code></p><p><b>6. Final result & interpretation</b><code>{fmtI(result)} {model==='cost'?'PKR estimated regional delivery cost':model==='traffic'?'integrated traffic-index measure':'integrand × area units'}; model-based numerical estimate, not measured operational data.</code></p></div>
    </section>
  </>;
}

type TripleModel = 'verify' | 'traffic' | 'demand';
type TripleMethod = 'midpoint' | 'trapezoid';
type TripleBounds = {x0:number;x1:number;y0:number;y1:number;z0:number;z1:number};
const tripleMeta:Record<TripleModel,{label:string;formula:string;units:string;meaning:string;fn:(x:number,y:number,z:number,p:number[])=>number}> = {
 verify:{label:'Exact verification · x + y + z',formula:'f(x,y,z) = x + y + z',units:'integrand-units × volume-units',meaning:'Analytical test function with a known exact result.',fn:(x,y,z)=>x+y+z},
 traffic:{label:'Space-time traffic exposure',formula:'T(x,y,t) = a + bx + cy + dt',units:'traffic-index × km² × hour',meaning:'The third coordinate is time t in hours, not physical height. This is modeled accumulated exposure over an area and time interval.',fn:(x,y,z,p)=>p[0]+p[1]*x+p[2]*y+p[3]*z},
 demand:{label:'Spatial delivery demand density',formula:'D(x,y,z) = a + bx + cy + dz',units:'packages / km³ × km³ = packages',meaning:'Here z is a genuine spatial coordinate in km. The integral estimates demand over a three-dimensional service volume.',fn:(x,y,z,p)=>p[0]+p[1]*x+p[2]*y+p[3]*z}
};
function tripleIntegral(fn:(x:number,y:number,z:number)=>number,b:TripleBounds,n:number,method:TripleMethod){
 const hx=(b.x1-b.x0)/n,hy=(b.y1-b.y0)/n,hz=(b.z1-b.z0)/n;let sum=0,evaluations=0;
 if(method==='midpoint'){for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){sum+=fn(b.x0+(i+.5)*hx,b.y0+(j+.5)*hy,b.z0+(k+.5)*hz);evaluations++;}}
 else{for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)for(let k=0;k<=n;k++){const w=((i===0||i===n)?0.5:1)*((j===0||j===n)?0.5:1)*((k===0||k===n)?0.5:1);sum+=w*fn(b.x0+i*hx,b.y0+j*hy,b.z0+k*hz);evaluations++;}}
 return {value:sum*hx*hy*hz,evaluations};
}
function TripleIntegralLab(){
 const [model,setModel]=useState<TripleModel>('verify'),[method,setMethod]=useState<TripleMethod>('midpoint'),[bounds,setBounds]=useState<TripleBounds>({x0:0,x1:2,y0:0,y1:3,z0:0,z1:4}),[params,setParams]=useState([2,.5,.75,.25]),[resolution,setResolution]=useState(8),[rotation,setRotation]=useState(35),[zoom,setZoom]=useState(1),[slice,setSlice]=useState(50),[partitions,setPartitions]=useState(true),[error,setError]=useState('');
 const meta=tripleMeta[model],fn=meta.fn,valid=Object.values(bounds).every(v=>Number.isFinite(v)&&Math.abs(v)<=1000)&&bounds.x1>bounds.x0&&bounds.y1>bounds.y0&&bounds.z1>bounds.z0&&params.every(v=>Number.isFinite(v)&&Math.abs(v)<=10000);
 const calc=useMemo(()=>valid?tripleIntegral((x,y,z)=>fn(x,y,z,params),bounds,resolution,method):null,[valid,fn,bounds,resolution,method,params]);
 const coarse=useMemo(()=>valid?tripleIntegral((x,y,z)=>fn(x,y,z,params),bounds,Math.max(2,Math.floor(resolution/2)),method).value:NaN,[valid,fn,bounds,resolution,method,params]);
 const exact=model==='verify'&&valid?(bounds.x1-bounds.x0)*(bounds.y1-bounds.y0)*(bounds.z1-bounds.z0)*(bounds.x0+bounds.x1+bounds.y0+bounds.y1+bounds.z0+bounds.z1)/2:null;
 const absError=exact===null||!calc?null:Math.abs(calc.value-exact),relError=absError===null||exact===null?null:absError/(Math.abs(exact)||1)*100,errorEstimate=calc?Math.abs(calc.value-coarse)/3:NaN;
 useEffect(() => {
  if (!valid || !calc || !Number.isFinite(calc.value)) return;
  try {
    localStorage.setItem('sr.math.triple', JSON.stringify({
      model, formula: meta.formula, bounds, method, resolution, result: calc.value,
      evaluations: calc.evaluations, exact, absoluteError: absError,
      relativeError: relError, refinementIndicator: errorEstimate, units: meta.units
    }));
  } catch { /* browser storage may be unavailable */ }
 }, [valid, calc, model, meta.formula, bounds, method, resolution, exact, absError, relError, errorEstimate, meta.units]);
 const fmt=(v:number)=>Number.isFinite(v)?v.toFixed(6):'—';
 const updateBound=(key:keyof TripleBounds,value:string)=>{const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>1000){setError('Bounds must be finite and within ±1000.');return;}setBounds(o=>({...o,[key]:n}));setError('');};
 const updateParam=(i:number,value:string)=>{const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>10000){setError('Coefficients must be finite and within ±10000.');return;}setParams(o=>o.map((v,j)=>i===j?n:v));setError('');};
 const ang=rotation*Math.PI/180,project=(x:number,y:number,z:number)=>({x:190+((x-bounds.x0)/(bounds.x1-bounds.x0)*2-1)*75*Math.cos(ang)*zoom-((y-bounds.y0)/(bounds.y1-bounds.y0)*2-1)*42*Math.sin(ang)*zoom,y:145+((x-bounds.x0)/(bounds.x1-bounds.x0)*2-1)*32*Math.sin(ang)*zoom+((y-bounds.y0)/(bounds.y1-bounds.y0)*2-1)*34*Math.cos(ang)*zoom-((z-bounds.z0)/(bounds.z1-bounds.z0))*105*zoom});
 const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(([x,y,z])=>project(bounds.x0+x*(bounds.x1-bounds.x0),bounds.y0+y*(bounds.y1-bounds.y0),bounds.z0+z*(bounds.z1-bounds.z0))),edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
 const latticeN=Math.min(resolution,8);
 const latticeCells=Array.from({length:latticeN*latticeN*latticeN},(_,i)=>{const x=i%latticeN,y=Math.floor(i/latticeN)%latticeN,z=Math.floor(i/(latticeN*latticeN));return <span key={i} style={{left:(8+x*11+z*2.5)+'%',top:(8+y*11-z*2.5)+'%',opacity:.35+.65*(x+y+z)/(3*Math.max(1,latticeN-1))}}/>;});
 const zSlice=bounds.z0+(bounds.z1-bounds.z0)*slice/100,plane=[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>project(bounds.x0+x*(bounds.x1-bounds.x0),bounds.y0+y*(bounds.y1-bounds.y0),zSlice));
 const dots=Array.from({length:5},(_,i)=>Array.from({length:5},(_,j)=>{const x=bounds.x0+(bounds.x1-bounds.x0)*(i+.5)/5,y=bounds.y0+(bounds.y1-bounds.y0)*(j+.5)/5,v=fn(x,y,zSlice,params);return {p:project(x,y,zSlice),v};})).flat(),lo=Math.min(...dots.map(d=>d.v)),hi=Math.max(...dots.map(d=>d.v));
 return <>
 <div className="math-hero"><div><span>NUMERICAL ANALYSIS / MULTIVARIABLE CALCULUS</span><h2>Triple integral calculator</h2><p>Numerically accumulate density over a rectangular 3D domain. Compare space-time traffic exposure with genuine spatial volume demand.</p></div><strong>∭E f(x,y,z) dV</strong></div>
 <div className="dashboard-grid calc-layout"><section className="panel"><div className="eyebrow">01 / INTEGRAND & DOMAIN</div><h2>Configure the volume</h2>
 <label className="setting">Density model<select value={model} onChange={e=>{const m=e.target.value as TripleModel;setModel(m);setParams(m==='traffic'?[4,1.2,.8,.15]:m==='demand'?[18,2,.7,.3]:[0,0,0,0]);}}>{Object.entries(tripleMeta).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
 <div className="formula-box">{meta.formula}</div><p className="muted">{meta.meaning}</p>
 {model!=='verify'&&<div className="calc-params">{['a','b','c','d'].map((k,i)=><label key={k}>{k.toUpperCase()}<input type="number" step=".1" value={params[i]} onChange={e=>updateParam(i,e.target.value)}/></label>)}</div>}
 <div className="eyebrow calc-subhead">02 / CONSTANT CARTESIAN LIMITS</div><div className="calc-params">{(['x0','x1','y0','y1','z0','z1'] as (keyof TripleBounds)[]).map(k=><label key={k}>{k.toUpperCase()}<input type="number" step=".1" value={bounds[k]} onChange={e=>updateBound(k,e.target.value)}/></label>)}</div>
 <div className="info">{model==='traffic'?'E = [x₀,x₁] × [y₀,y₁] × [t₀,t₁]. The third coordinate is time in hours.':'E = [x₀,x₁] × [y₀,y₁] × [z₀,z₁]. All coordinates are spatial.'}</div>
 <div className="eyebrow calc-subhead">03 / NUMERICAL METHOD</div><label className="setting">Integration method<select value={method} onChange={e=>setMethod(e.target.value as TripleMethod)}><option value="midpoint">3D composite midpoint</option><option value="trapezoid">3D composite trapezoidal</option></select></label>
 <label className="setting">Subdivisions per axis<select value={resolution} onChange={e=>setResolution(Number(e.target.value))}>{[4,6,8,10,12,16].map(n=><option key={n} value={n}>{n} × {n} × {n}</option>)}</select></label>
 {error&&<div className="calc-error"><AlertCircle size={14}/>{error}</div>}{!valid&&<div className="calc-error">Invalid region: each upper bound must exceed its lower bound; values must be finite.</div>}
 </section><section className="panel"><div className="eyebrow">04 / NUMERICAL RESULT</div><h2>Accumulated density</h2><div className="calc-value">{calc?fmt(calc.value):'—'}<small>{meta.units}</small></div>
 <div className="road"><span>Numerical method</span><b>{method==='midpoint'?'3D midpoint':'3D trapezoidal'}</b></div><div className="road"><span>Evaluation points</span><b>{calc?.evaluations.toLocaleString()??'—'}</b></div><div className="road"><span>Grid cells</span><b>{resolution}³ = {resolution**3}</b></div><div className="road"><span>Refinement error indicator</span><b>{fmt(errorEstimate)}</b></div>
 {exact!==null&&<><div className="road"><span>Exact analytical result</span><b>{fmt(exact)}</b></div><div className="road"><span>Absolute error</span><b>{fmt(absError??NaN)}</b></div><div className="road"><span>Relative error</span><b>{fmt(relError??NaN)}%</b></div><div className="info">For x+y+z on the specified box, the exact integral is 108, not 72: the box volume is 24 and the mean value of the integrand is 4.5, so 24 × 4.5 = 108.</div></>}
 <div className="formula-box">{calc?'Iₙ = '+fmt(calc.value)+'; Iₙ/₂ = '+fmt(coarse)+'; difference = '+fmt(Math.abs(calc.value-coarse))+'.':'No result: correct the integration limits.'}</div><label className="plot-controls"><input type="checkbox" checked={partitions} onChange={e=>setPartitions(e.target.checked)}/> Show partition samples</label></section></div>
 <div className="dashboard-grid"><section className="panel"><div className="eyebrow">05 / 3D VOLUME VIEW</div><h2>Integration domain and density slice</h2>
 <div className="surface-controls"><label>Rotation {rotation}°<input type="range" min="0" max="360" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label><label>Zoom {zoom.toFixed(1)}×<input type="range" min=".6" max="1.6" step=".1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div>
 <label className="setting">Selected slice {slice}% along third axis<input type="range" min="0" max="100" value={slice} onChange={e=>setSlice(Number(e.target.value))}/></label>
 <svg className="surface-plot integral-surface" viewBox="0 0 380 300" role="img" aria-label="Rotatable three dimensional integration bounding box">
 <polygon points={plane.map(p=>p.x+','+p.y).join(' ')} fill="#16b8a6" fillOpacity=".12" stroke="#38c9e8" strokeWidth="1.5" strokeDasharray="5 3"/>
 {partitions&&dots.map((d,i)=><circle key={i} cx={d.p.x} cy={d.p.y} r="5" fill={'hsl('+(185-140*(d.v-lo)/(hi-lo||1))+',68%,52%)'} stroke="#dff" strokeOpacity=".45"/>)}
 {edges.map(([a,b],i)=><line key={i} x1={corners[a].x} y1={corners[a].y} x2={corners[b].x} y2={corners[b].y} stroke="#38c9e8" strokeWidth="1.8"/>)}
 {corners.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="2.7" fill="#f5a623"/>)}
 <text x="18" y="282" fill="currentColor" fontSize="10">{model==='traffic'?'third axis = time t':'third axis = spatial z'}</text></svg>
 <small className="muted">Transparent wireframe encloses E. The colored plane is the selected z/t slice; point colors encode the sampled density. This is a projected mathematical view.</small></section>
 <section className="panel"><div className="eyebrow">06 / NUMERICAL PARTITIONS</div><h2>3D cell lattice</h2><div className="triple-grid" role="img" aria-label="Schematic three dimensional numerical partition">{latticeCells}</div>
 <div className="road"><span>Domain measure</span><b>{fmt((bounds.x1-bounds.x0)*(bounds.y1-bounds.y0)*(bounds.z1-bounds.z0))} coordinate-units³</b></div><div className="road"><span>Slice coordinate</span><b>{fmt(zSlice)}</b></div><small className="muted">Lattice is a schematic; numerical result comes from the quadrature engine.</small></section></div>
 <section className="panel"><div className="eyebrow">07 / WORKED ITERATED INTEGRAL</div><h2>Step-by-step mathematical solution</h2><div className="calc-steps">
 <p><b>1. Function definition</b><code>{meta.formula}</code></p><p><b>2. Three integration limits</b><code>x: {bounds.x0}→{bounds.x1}; y: {bounds.y0}→{bounds.y1}; {model==='traffic'?'t':'z'}: {bounds.z0}→{bounds.z1}</code></p>
 <p><b>3. Triple integral setup</b><code>∫[{bounds.x0},{bounds.x1}] ∫[{bounds.y0},{bounds.y1}] ∫[{bounds.z0},{bounds.z1}] {model==='traffic'?'T(x,y,t)':'f(x,y,z)'} d{model==='traffic'?'t':'z'} dy dx</code></p>
 <p><b>4. Numerical method</b><code>{method==='midpoint'?'Midpoint cell-centre sum':'Tensor-product trapezoidal weighted sum'}; n={resolution}; {calc?.evaluations??0} function evaluations.</code></p>
 <p><b>5. Calculation result</b><code>{calc?fmt(calc.value):'Not available'}; refinement indicator {fmt(errorEstimate)}.</code></p><p><b>6. Units & interpretation</b><code>{meta.units}. {meta.meaning}</code></p></div></section>
 </>;
}
function App() {
  const [savedSettings] = useState(() => readStored<Record<string, unknown>>('sr.settings', {}));
  const [page, setPage] = useState<Page>('Dashboard'),
    [locations, setLocations] = useState<Location[]>(() => normalizeLocations(readStored<unknown>('sr.locations', seed)));
  const [dark, setDark] = useState(
      localStorage.getItem('sr.theme') !== 'light'
    ),
    [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(''),
    [notice, setNotice] = useState(''),
    [selected, setSelected] = useState<string[]>(() => readStored<string[]>('sr.selected', [])),
    [result, setResult] = useState<Result | null>(() => {
      const saved = readStored<Result | null>('sr.route.result', null);
      if (!saved || !Number.isFinite(saved.distance) || !Number.isFinite(saved.duration) || !Number.isFinite(saved.cost) || !Array.isArray(saved.order)) return null;
      const warehouseId = locations.find(point => point.type === 'Warehouse')?.id;
      return warehouseId ? { ...saved, order: saved.order.map(id => id === 'start' ? warehouseId : id) } : saved;
    });
  const [apiState, setApiState] = useState('checking'),
    [routeBusy, setRouteBusy] = useState(false),
    [routeError, setRouteError] = useState(''),
    [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(() => {
      const saved = readStored<OptimizationResult | null>('sr.route.optimization', null);
      if (!saved || !Number.isFinite(saved.beforeDistance) || !Number.isFinite(saved.afterDistance) || !Number.isFinite(saved.beforeCost) || !Number.isFinite(saved.afterCost) || !Array.isArray(saved.originalOrder) || !Array.isArray(saved.optimizedOrder)) return null;
      const warehouseId = locations.find(point => point.type === 'Warehouse')?.id;
      if (!warehouseId) return saved;
      const replaceStart = (order: string[]) => order.map(id => id === 'start' ? warehouseId : id);
      return { ...saved, originalOrder: replaceStart(saved.originalOrder), optimizedOrder: replaceStart(saved.optimizedOrder) };
    }),
    [algorithm, setAlgorithm] = useState<'nn-2opt' | 'dijkstra'>(() => String(savedSettings.algorithm ?? 'nn-2opt') as 'nn-2opt' | 'dijkstra'),
    [routeObjective, setRouteObjective] = useState(() => String(savedSettings.routeObjective ?? 'balanced')),
    [returnToWarehouse, setReturnToWarehouse] = useState(savedSettings.returnToWarehouse !== false),
    [alpha, setAlpha] = useState(String(savedSettings.alpha ?? '1')),
    [beta, setBeta] = useState(String(savedSettings.beta ?? '0.5')),
    [gamma, setGamma] = useState(String(savedSettings.gamma ?? '0.25')),
    [fuelRate, setFuelRate] = useState(String(savedSettings.fuelRate ?? '1')),
    [maxIterations, setMaxIterations] = useState(String(savedSettings.maxIterations ?? '100')),
    [modal, setModal] = useState(false),
    [editing, setEditing] = useState<Location | null>(null),
    [lastRun, setLastRun] = useState(() => readStored<string>('sr.lastRun', 'Not run yet'));
  const [vehicleSettings, setVehicleSettings] = useState<VehicleSettings>(() => normalizeVehicleSettings(readStored<unknown>('sr.vehicle.settings', null)));
  const [rate, setRate] = useState(String(savedSettings.rate ?? '92')),
    [speed, setSpeed] = useState(String(savedSettings.speed ?? '28')),
    [trafficFactor, setTrafficFactor] = useState(String(savedSettings.trafficFactor ?? '1.15')),
    [handling, setHandling] = useState(String(savedSettings.handling ?? '35')),
    [traffic, setTraffic] = useState(String(savedSettings.traffic ?? 'Balanced')),
    [notifications, setNotifications] = useState(savedSettings.notifications !== false);
  const [form, setForm] = useState({
    name: '',
    address: '',
    lat: '0',
    lng: '0',
    type: 'Delivery' as 'Warehouse' | 'Delivery',
    demand: '15',
    customer: '',
    priority: 'Normal' as 'Low' | 'Normal' | 'High' | 'Urgent',
    weight: '1',
    timeWindow: '09:00–17:00',
  });
  useEffect(() => {
    localStorage.setItem('sr.locations', JSON.stringify(locations));
  }, [locations]);
  useEffect(() => {
    localStorage.setItem('sr.theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => { localStorage.setItem('sr.selected', JSON.stringify(selected)); }, [selected]);
  useEffect(() => { localStorage.setItem('sr.route.result', JSON.stringify(result)); }, [result]);
  useEffect(() => { localStorage.setItem('sr.route.optimization', JSON.stringify(optimizationResult)); }, [optimizationResult]);
  useEffect(() => { localStorage.setItem('sr.lastRun', JSON.stringify(lastRun)); }, [lastRun]);
  useEffect(() => { localStorage.setItem('sr.settings', JSON.stringify({rate,speed,trafficFactor,handling,traffic,notifications,alpha,beta,gamma,fuelRate,maxIterations,returnToWarehouse,algorithm,routeObjective})); }, [rate,speed,trafficFactor,handling,traffic,notifications,alpha,beta,gamma,fuelRate,maxIterations,returnToWarehouse,algorithm,routeObjective]);
  useEffect(() => { localStorage.setItem('sr.vehicle.settings', JSON.stringify(vehicleSettings)); }, [vehicleSettings]);
  useEffect(() => {
    api
      .get('/api/health')
      .then(() => setApiState('online'))
      .catch(() => setApiState('local'));
  }, []);
  const deliveries = locations.filter(p => p.type === 'Delivery'),
    warehouse = locations.find(p => p.type === 'Warehouse');
  const selectedVehicle = vehicleSettings.vehicles.find(profile => profile.id === vehicleSettings.selectedVehicle) || defaultVehicleProfiles[1];
  const routeCosts = useMemo(
    () => {
      if (!result) return null;
      const required = [vehicleSettings.fuelPrices[selectedVehicle.fuelType], selectedVehicle.consumption];
      const optional = [selectedVehicle.maintenancePerKm, vehicleSettings.driverHourlyCost, vehicleSettings.tollCharges, vehicleSettings.loadingCharges, vehicleSettings.parkingCharges, vehicleSettings.otherExpenses, vehicleSettings.fixedTripCost, vehicleSettings.serviceMinutesPerDelivery];
      if (required.some(value => !Number.isFinite(Number(value)) || Number(value) <= 0) || optional.some(value => !Number.isFinite(Number(value)) || Number(value) < 0)) return null;
      return calculateRouteCosts(result, selectedVehicle, vehicleSettings, selected.length);
    },
    [result, selectedVehicle, vehicleSettings, selected.length]
  );
  const routeWeight = selected.reduce((sum, id) => sum + (locations.find(point => point.id === id)?.weight || 0), 0);
  useEffect(() => { const validIds = new Set(locations.filter(p => p.type === 'Delivery').map(p => p.id)); setSelected(old => { const next = old.filter(id => validIds.has(id)); return next.length === old.length ? old : next; }); }, [locations]);
  const computed = useMemo(() => heuristic(locations), [locations]),
    filtered = locations.filter(p =>
      (p.name + ' ' + p.address).toLowerCase().includes(search.toLowerCase())
    );
  const toast = (s: string) => {
    setNotice(s);
    window.setTimeout(() => setNotice(''), 3000);
  };
  const go = (p: Page) => {
    setPage(p);
    setMobile(false);
    setSearch('');
  };
  const updateVehicleSettings = (patch: Partial<VehicleSettings>) => {
    setVehicleSettings(old => ({ ...old, ...patch }));
    setOptimizationResult(null);
  };
  const updateVehicle = (patch: Partial<VehicleProfile>) => {
    setVehicleSettings(old => ({
      ...old,
      vehicles: old.vehicles.map(profile => profile.id === old.selectedVehicle ? { ...profile, ...patch } : profile),
    }));
    setOptimizationResult(null);
  };
  const vehicleConfigurationError = () => {
    const fuelPrice = Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType]);
    if (!Number.isFinite(fuelPrice) || fuelPrice <= 0) return 'Enter a fuel price greater than zero PKR per litre for ' + selectedVehicle.fuelType + '.';
    const consumption = Number(selectedVehicle.consumption);
    if (!Number.isFinite(consumption) || consumption <= 0) return 'Enter a fuel consumption greater than zero litres per 100 km.';
    const nonNegative = [
      selectedVehicle.maintenancePerKm,
      vehicleSettings.driverHourlyCost,
      vehicleSettings.tollCharges,
      vehicleSettings.loadingCharges,
      vehicleSettings.parkingCharges,
      vehicleSettings.otherExpenses,
      vehicleSettings.fixedTripCost,
      vehicleSettings.serviceMinutesPerDelivery,
    ];
    if (nonNegative.some(value => !Number.isFinite(Number(value)) || Number(value) < 0)) return 'Vehicle operating costs and service time must be zero or greater.';
    if (selectedVehicle.capacityKg.trim() && (!Number.isFinite(Number(selectedVehicle.capacityKg)) || Number(selectedVehicle.capacityKg) < 0)) return 'Vehicle capacity must be zero or greater.';
    return null;
  };
  const googleCostInputs = () => ({
    fuelPricePerLitre: Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType]),
    fuelConsumptionLPer100Km: Number(selectedVehicle.consumption),
    driverHourlyCost: Number(vehicleSettings.driverHourlyCost),
    vehicleCostPerKm: Number(selectedVehicle.maintenancePerKm),
    handlingCostPerPackage: 0,
    tollCharges: vehicleSettings.includeTolls ? Number(vehicleSettings.tollCharges) : 0,
    loadingUnloadingCharges: vehicleSettings.includeLoading ? Number(vehicleSettings.loadingCharges) : 0,
    parkingCharges: vehicleSettings.includeParking ? Number(vehicleSettings.parkingCharges) : 0,
    otherExpenses: vehicleSettings.includeOther ? Number(vehicleSettings.otherExpenses) : 0,
    fixedTripCost: vehicleSettings.includeFixed ? Number(vehicleSettings.fixedTripCost) : 0,
  });
  const currentVehicleError = vehicleConfigurationError();
  const openForm = (p?: Location) => {
    setEditing(p || null);
    setForm(
      p
        ? {
            name: p.name,
            address: p.address,
            lat: String(p.lat),
            lng: String(p.lng),
            type: p.type,
            demand: String(p.demand),
            customer: p.customer || '',
            priority: p.priority || 'Normal',
            weight: String(p.weight ?? 1),
            timeWindow: p.timeWindow || '09:00–17:00',
          }
        : {
            name: '',
            address: '',
            lat: '0',
            lng: '0',
            type: 'Delivery',
            demand: '15',
            customer: '',
            priority: 'Normal',
            weight: '1',
            timeWindow: '09:00–17:00',
          }
    );
    setModal(true);
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const x = Number(form.lat), y = Number(form.lng), demand = Number(form.demand), weight = Number(form.weight);
    if (
      !form.name.trim() ||
      !form.address.trim() ||
      !Number.isFinite(x) || Math.abs(x) > 100000 || !Number.isFinite(y) || Math.abs(y) > 100000 || !Number.isFinite(demand) || demand < 0 || !Number.isFinite(weight) || weight < 0 || weight > 100000
    ) {
      toast('Check required fields and coordinate ranges.');
      return;
    }
    if (
      form.type === 'Warehouse' &&
      locations.some(p => p.type === 'Warehouse' && p.id !== editing?.id)
    ) {
      toast('Only one primary warehouse is supported.');
      return;
    }
    const item: Location = {
      id: editing?.id || 'loc-' + Date.now(),
      name: form.name.trim(),
      address: form.address.trim(),
      x, y, lat: x, lng: y, type: form.type, demand,
      customer: form.customer.trim(), priority: form.priority, weight, timeWindow: form.timeWindow,
    };
    setLocations(old =>
      editing ? old.map(p => (p.id === editing.id ? item : p)) : [...old, item]
    );
    setModal(false);
    setResult(null);
    setOptimizationResult(null);
    toast(editing ? 'Location updated.' : 'Location added.');
  };
  const remove = (id: string) => {
    if (locations.find(p => p.id === id)?.type === 'Warehouse') {
      toast('Set another warehouse before removing this one.');
      return;
    }
    const target = locations.find(p => p.id === id);
    if (!target || !window.confirm('Delete ' + target.name + '? This also removes it from the selected route.')) return;
    setLocations(old => old.filter(p => p.id !== id));
    setSelected(old => old.filter(x => x !== id));
    setResult(null);
    setOptimizationResult(null);
    toast('Location removed.');
  };
  const optimize = async () => {
    if (selected.length === 0) { setResult(null); setRouteError('Select at least one delivery destination before calculating.'); return; }
    if (!warehouse) { setRouteError('Set a warehouse before calculating a Google Maps route.'); return; }
    const pts = locations.filter(p => p.type === 'Warehouse' || selected.includes(p.id));
    if (pts.length < 2 || pts.length > 26) { setRouteError('Google Maps supports up to 25 delivery waypoints per route.'); return; }
    if (pts.some(p => !p.address.trim())) { setRouteError('Every selected stop needs a complete street address.'); return; }
    const configError = vehicleConfigurationError();
    if (configError) { setRouteError(configError); return; }
    setRouteBusy(true); setRouteError(''); setResult(null);
    try {
      const response = await api.post('/api/google/routes', {
        origin: { name: warehouse.name, address: warehouse.address },
        locations: pts.filter(p => p.type === 'Delivery').map(p => ({ id: p.id, name: p.name, address: p.address, packages: Math.max(1, p.demand || 1), serviceMinutes: Number(vehicleSettings.serviceMinutesPerDelivery) })),
        returnToWarehouse,
        costs: googleCostInputs(),
      });
      const data = response.data as GoogleRouteResponse;
      const candidate = chooseGoogleCandidate(data, routeObjective, selectedVehicle, vehicleSettings, selected.length);
      setResult(routeCandidateResult(candidate, data.provider + ' · road-route candidate selected by ' + routeObjective.replace('-', ' '), data.provider, data.originAddress, data.destinationAddress, warehouse.id));
      setApiState('online'); setLastRun(new Date().toLocaleTimeString()); toast('Google Maps road route calculated successfully.');
    } catch (err) { setRouteError(err instanceof Error ? err.message : 'Google Maps route request failed.'); setApiState('local'); }
    finally { setRouteBusy(false); }
  };
  const runOptimization = async () => {
    if (!warehouse || selected.length === 0) { setRouteError('Select a warehouse and at least one delivery stop.'); return; }
    const pts = locations.filter(p => p.type === 'Warehouse' || selected.includes(p.id));
    if (pts.length > 26 || pts.some(p => !p.address.trim())) { setRouteError('Google waypoint optimization supports up to 25 addressed delivery stops.'); return; }
    const configError = vehicleConfigurationError();
    if (configError) { setRouteError(configError); return; }
    setRouteBusy(true); setRouteError(''); setOptimizationResult(null);
    try {
      const response = await api.post('/api/google/routes', {
        origin: { name: warehouse.name, address: warehouse.address },
        locations: pts.filter(p => p.type === 'Delivery').map(p => ({ id: p.id, name: p.name, address: p.address, packages: Math.max(1, p.demand || 1), serviceMinutes: Number(vehicleSettings.serviceMinutesPerDelivery) })),
        returnToWarehouse,
        costs: googleCostInputs(),
      });
      const data = response.data as GoogleRouteResponse;
      const candidate = chooseGoogleCandidate(data, routeObjective, selectedVehicle, vehicleSettings, selected.length);
      const route = routeCandidateResult(candidate, data.provider + ' · Google Maps route candidate selected by ' + routeObjective.replace('-', ' '), data.provider, data.originAddress, data.destinationAddress, warehouse.id);
      const beforeCosts = calculateRouteCosts({ distance: data.original.distanceKm, duration: data.original.durationMinutes, legs: data.original.legs }, selectedVehicle, vehicleSettings, selected.length);
      const afterCosts = calculateRouteCosts({ distance: candidate.distanceKm, duration: candidate.durationMinutes, legs: candidate.legs }, selectedVehicle, vehicleSettings, selected.length);
      const beforeObjective = googleCandidateObjective(data.original, data, routeObjective, selectedVehicle, vehicleSettings, selected.length);
      const afterObjective = googleCandidateObjective(candidate, data, routeObjective, selectedVehicle, vehicleSettings, selected.length);
      const improvement = beforeObjective > 0 ? ((beforeObjective - afterObjective) / beforeObjective) * 100 : 0;
      setResult(route);
      setOptimizationResult({
        algorithm: 'Google Maps Routes API · ' + routeObjective.replace('-', ' ') + ' selected from original and waypoint-optimized road routes',
        originalOrder: data.original.order.map(id => id === 'start' ? warehouse.id : id), optimizedOrder: candidate.order.map(id => id === 'start' ? warehouse.id : id),
        beforeDistance: data.original.distanceKm, afterDistance: candidate.distanceKm,
        beforeObjective, afterObjective,
        beforeDuration: data.original.durationMinutes, afterDuration: candidate.durationMinutes,
        beforeCost: beforeCosts.total, afterCost: afterCosts.total,
        improvement, iterations: 1, history: [], edgeCount: pts.length * (pts.length - 1) / 2,
        googleRoute: route,
      });
      setApiState('online'); setLastRun(new Date().toLocaleTimeString()); toast('Google Maps route candidates compared using the selected objective.');
    } catch (err) { setRouteError(err instanceof Error ? err.message : 'Google Maps optimization failed.'); setApiState('local'); }
    finally { setRouteBusy(false); }
  };
  const restore = () => {
    setOptimizationResult(null);
    setLocations(seed);
    setSelected([]);
    setResult(null);
    setOptimizationResult(null);
    toast('Synthetic sample network restored.');
  };
  const csv = () => {
    const rows = [
      ['Name', 'Customer', 'Address', 'X', 'Y', 'Type', 'Priority', 'Weight kg', 'Time window', 'Demand'],
      ...locations.map(p => [p.name, p.customer || '', p.address, p.x, p.y, p.type, p.priority || 'Normal', p.weight ?? 0, p.timeWindow || '', p.demand]),
    ];
    const blob = new Blob(
      [
        rows
          .map(r =>
            r.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(',')
          )
          .join('\n'),
      ],
      { type: 'text/csv' }
    );
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = 'smartroute-locations.csv';
    a.click();
    URL.revokeObjectURL(u);
  };
  const exportPdf = () => {
    const popup = window.open('', '_blank');
    if (!popup) { toast('Allow pop-ups for this site to create the printable PDF report.'); return; }
    const esc = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch] || ch));
    const snapshot = (key: string): Record<string, unknown> | null => {
      try { return JSON.parse(localStorage.getItem(key) || 'null') as Record<string, unknown> | null; }
      catch { return null; }
    };
    const calculus = snapshot('sr.math.calculus'), double = snapshot('sr.math.double'), triple = snapshot('sr.math.triple');
    const routeIds = optimizationResult?.optimizedOrder || result?.order || [];
    const ordered = routeIds.map(id => locations.find(p => p.id === id)).filter((p): p is Location => Boolean(p));
    const minX = Math.min(...locations.map(p => p.x), 0), maxX = Math.max(...locations.map(p => p.x), 1);
    const minY = Math.min(...locations.map(p => p.y), 0), maxY = Math.max(...locations.map(p => p.y), 1);
    const xy = (p: Location) => ({x: 28 + (p.x-minX)/(maxX-minX||1)*664, y: 20 + (maxY-p.y)/(maxY-minY||1)*220});
    const routePath = ordered.map(p => { const q=xy(p); return q.x+','+q.y; }).join(' ');
    const dots = locations.map(p => { const q=xy(p); return '<circle cx="'+q.x+'" cy="'+q.y+'" r="'+(p.type==='Warehouse'?7:4)+'" fill="'+(p.type==='Warehouse'?'#f5a623':'#16b8a6')+'"/><text x="'+(q.x+7)+'" y="'+(q.y-7)+'" font-size="9" fill="#172633">'+esc(p.name)+'</text>'; }).join('');
    const locationRows = locations.map(p => '<tr><td>'+esc(p.name)+'</td><td>'+esc(p.customer||'—')+'</td><td>'+esc(p.type)+'</td><td>'+p.x+'</td><td>'+p.y+'</td><td>'+esc(p.priority||'Normal')+'</td><td>'+p.demand+'</td></tr>').join('');
    const names = (ids: string[]) => ids.map(id => locations.find(p=>p.id===id)?.name || id).join(' → ');
    const opt = optimizationResult
      ? '<p><b>Algorithm:</b> '+esc(optimizationResult.algorithm)+'</p><p><b>Original sequence:</b> '+esc(names(optimizationResult.originalOrder))+'</p><p><b>Optimized sequence:</b> '+esc(names(optimizationResult.optimizedOrder))+'</p><p><b>Distance:</b> '+optimizationResult.beforeDistance+' → '+optimizationResult.afterDistance+' model units</p><p><b>Estimated cost:</b> '+esc(fmt(optimizationResult.beforeCost))+' → '+esc(fmt(optimizationResult.afterCost))+'</p><p><b>Objective improvement:</b> '+optimizationResult.improvement+'% (computed; may be negative)</p>'
      : '<p>No optimization result has been saved in this session.</p>';
    const calcRows = [
      ['Multivariable calculus', calculus ? String(calculus.formula)+'; F='+String(calculus.value)+'; gradient='+JSON.stringify(calculus.gradient)+'; directional='+String(calculus.directional) : 'No saved calculation'],
      ['Double integral', double ? String(double.formula)+'; result='+String(double.result)+'; method='+String(double.method)+'; bounds='+JSON.stringify(double.bounds)+'; exact='+String(double.exact??'not available')+'; error='+String(double.absoluteError??double.errorEstimate) : 'No saved calculation'],
      ['Triple integral', triple ? String(triple.formula)+'; result='+String(triple.result)+'; method='+String(triple.method)+'; bounds='+JSON.stringify(triple.bounds)+'; exact='+String(triple.exact??'not available')+'; evaluations='+String(triple.evaluations)+'; absolute error='+String(triple.absoluteError??'not available') : 'No saved calculation']
    ];
    const html = '<!doctype html><html><head><meta charset="utf-8"><title>SmartRoute 3D · Technical Report</title><style>body{font:12px Arial,sans-serif;color:#172633;margin:28px}h1{margin:0;color:#123e40}h2{font-size:16px;border-bottom:2px solid #16b8a6;padding-bottom:6px;margin-top:26px}.muted{color:#60717d}.notice{padding:10px;background:#fff6e5;border-left:3px solid #f5a623}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #d8e1e5;padding:7px;text-align:left;font-size:10px}th{background:#edf3f4}p{line-height:1.55;overflow-wrap:anywhere}.map{border:1px solid #d8e1e5;margin-top:12px}@media print{body{margin:14mm}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}</style></head><body><h1>SmartRoute 3D</h1><p class="muted">Delivery Route & Mathematical Optimization · Technical report · '+esc(new Date().toLocaleString())+'</p><div class="notice">Model disclosure: locations may be synthetic or user-entered. Distances use planar X/Y coordinates; traffic multipliers are configured assumptions, not live road data. Browser-local persistence is used in this prototype.</div><h2>1. Delivery network</h2><p><b>Warehouse:</b> '+esc(warehouse?.name||'Not configured')+' · <b>Destinations:</b> '+deliveries.length+' · <b>Selected:</b> '+selected.length+'</p><table><thead><tr><th>Location</th><th>Customer</th><th>Type</th><th>X</th><th>Y</th><th>Priority</th><th>Demand</th></tr></thead><tbody>'+locationRows+'</tbody></table><svg class="map" viewBox="0 0 720 260" width="100%" role="img" aria-label="Coordinate network and calculated route"><polyline points="'+routePath+'" fill="none" stroke="#168f83" stroke-width="3"/>'+dots+'</svg><h2>2. Route calculation</h2>'+(result?'<p><b>Estimate method:</b> '+esc(result.method)+' · <b>Sequence:</b> '+esc(names(result.order))+'</p><p><b>Distance:</b> '+result.distance+' road km · <b>Duration:</b> '+result.duration+' estimated minutes · <b>Cost:</b> '+esc(fmt(result.cost))+'</p>':'<p>No route estimate has been run.</p>')+opt+'<p><b>Cost assumptions:</b> '+esc(rate)+' PKR/distance unit · '+esc(speed)+' distance units/hour · traffic multiplier '+esc(trafficFactor)+' · handling '+esc(handling)+' PKR/stop.</p><h2>3. Mathematical models and latest results</h2><table><thead><tr><th>Module</th><th>Saved function, method and result</th></tr></thead><tbody>'+calcRows.map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>').join('')+'</tbody></table><h2>4. Numerical interpretation</h2><p>Euclidean segment distance: d=√((x₂−x₁)²+(y₂−y₁)²). Route distance is the sum of route segments. The optimization objective is J=α·Distance+β·TrafficCost+γ·FuelCost. Double integrals approximate ∬R f(x,y)dA; triple integrals approximate ∭E f(x,y,z)dV, with the third coordinate interpreted as time in the space-time traffic model.</p><p class="muted">This report includes only calculation snapshots available in this browser at export time. Exact answers are included only where the module provides an analytical verification case.</p><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));</script></body></html>';
    const reportHtml = html
      .replace(/<b>Cost:<\/b>[^<]*<\/p>/, () => '<b>Cost:</b> ' + esc(routeCosts ? fmtPKR(routeCosts.total) : 'Unavailable—verify vehicle settings') + '</p>')
      .replace(/<b>Cost assumptions:<\/b>[^<]*<\/p>/, () => '<b>Vehicle cost assumptions:</b> ' + esc(selectedVehicle.category) + ' · ' + esc(selectedVehicle.fuelType) + ' · ' + esc(selectedVehicle.consumption) + ' L/100 km · ' + esc(vehicleSettings.fuelPrices[selectedVehicle.fuelType]) + ' PKR/L · maintenance ' + esc(selectedVehicle.maintenancePerKm) + ' PKR/km · driver ' + esc(vehicleSettings.driverHourlyCost) + ' PKR/hour.</p>');
    popup.document.open(); popup.document.write(reportHtml); popup.document.close(); popup.focus();
  };
  const desc: Record<Page, string> = {
    Dashboard:
      'A command view of the delivery network using clearly labelled demonstration data.',
    'Delivery Locations': 'Manage customer, priority, package weight, time windows, and X/Y coordinates.',
    'Route Planner': 'Calculate real driving routes, road distances and traffic-aware travel times with Google Maps.',
    'Route Optimization':
      'Optimize real road waypoints with Google Maps and compare original and optimized routes.',
    'Calculus Laboratory':
      'Evaluate multivariable logistics fields, partial derivatives, gradients and directional derivatives.',
    'Double Integrals':
      'Explore area-weighted cost accumulation over a service region.',
    'Triple Integrals': 'Model spatial density and accumulated logistics load.',
    '3D Visualization Studio':
      'Inspect network coordinates in a spatial workspace.',
    'Mathematical Results':
      'Review computed estimates and numerical assumptions.',
    Reports: 'Generate a technical route and mathematics report, print or save it as PDF, and export location CSV.',
    Settings: 'Configure planning assumptions and interface preferences.',
  };
  const heading = (ey: string, title: string, action?: React.ReactNode) => (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{ey}</div>
        <h1>{title}</h1>
        <p>{desc[page]}</p>
      </div>
      {action}
    </div>
  );
  const stat = (
    label: string,
    value: string,
    sub: string,
    Icon: typeof Activity
  ) => (
    <div className="stat-card">
      <div className="stat-top">
        {label}
        <span>
          <Icon size={17} />
        </span>
      </div>
      <b className="stat-value">{value}</b>
      <small>● {sub}</small>
    </div>
  );
  function Map({ points = locations, routeOrder = [] }: { points?: Location[]; routeOrder?: string[] }) {
    const ordered = routeOrder.map(id => points.find(p => p.id === id)).filter((p): p is Location => Boolean(p));
    const path = ordered.length ? [...ordered, ordered[0]] : [];
    const xy = (p: Location) => ({ x: 35 + ((p.x + 4) / 12) * 530, y: 25 + ((10 - p.y) / 16) * 250 });
    return <div className="network-map"><div className="map-grid" /><svg viewBox="0 0 600 300" preserveAspectRatio="none">{path.length > 1 && <polyline points={path.map(p => { const q = xy(p); return q.x + ',' + q.y; }).join(' ')} className="route-line" />}</svg>{points.map((p, i) => <div key={p.id} className={'map-pin ' + (p.type === 'Warehouse' ? 'hub' : '')} style={{ left: (8 + ((p.x + 4) / 12) * 84) + '%', top: (8 + ((10 - p.y) / 16) * 84) + '%' }}><span>{p.type === 'Warehouse' ? '◆' : i}</span><small>{p.type === 'Warehouse' ? 'WAREHOUSE · ' : ''}{p.name}</small></div>)}<div className="map-stamp">X / Y COORDINATE MODEL · {routeOrder.length ? 'ROUTE PREVIEW' : 'NETWORK'}</div></div>;
  }
  const dashboard = (
    <>
      {heading(
        'OPERATIONS / OVERVIEW',
        'Good afternoon, operator',
        <button className="btn primary" onClick={() => go('Route Planner')}>
          <Zap size={15} /> Plan a route
        </button>
      )}
      <div className="sim-banner">
        ● DEMONSTRATION ENVIRONMENT{' '}
        <span>
          Network, cost, and traffic indicators use synthetic sample data.
        </span>
      </div>
      <div className="stats-grid">
        {stat(
          'Delivery locations',
          String(deliveries.length),
          'Sample network',
          MapPin
        )}
        {stat(
          'Active route plans',
          result ? '01' : '00',
          result ? 'Estimate available' : 'No run yet',
          Route
        )}
        {stat(
          'Estimated distance',
          result ? result.distance.toFixed(1) + ' km' : 'Not calculated',
          'Google Maps road distance',
          Navigation
        )}
        {stat(
          'Estimated delivery cost',
          result && routeCosts ? fmtPKR(routeCosts.total) : result ? 'Update vehicle inputs' : 'Not calculated',
          'Current vehicle and configured operating expenses',
          Gauge
        )}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">GEOSPATIAL OVERVIEW</div>
              <h2>Delivery network</h2>
            </div>
            <button
              className="icon-btn"
              onClick={() => go('3D Visualization Studio')}
            >
              ↗
            </button>
          </div>
          <Map />
          <div className="legend">
            <span>🟠 Warehouse</span>
            <span>● Delivery point</span>
            <span>— Indicative path</span>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">SYSTEM ACTIVITY</div>
              <h2>Recent operations</h2>
            </div>
            <span className="tag">LOCAL</span>
          </div>
          <div className="activity">
            <b>
              <Database /> Sample network loaded
            </b>
            <small>
              {locations.length} locations in this browser workspace
            </small>
            <b>
              <GitBranch />{' '}
              {result
                ? 'Route estimate generated'
                : 'Awaiting route calculation'}
            </b>
            <small>
              {result?.method || 'Run the planner to calculate a route'}
            </small>
            <b>
              <Activity /> Traffic profile: {traffic}
            </b>
            <small>Illustrative intensity · not live traffic</small>
          </div>
          <button
            className="text-action"
            onClick={() => go('Mathematical Results')}
          >
            View calculation details →
          </button>
        </section>
        <section className="panel">
          <div className="eyebrow">COST MODEL / ESTIMATE</div>
          <h2>Current trip operating cost</h2>
          <div className="chart-total">
            {routeCosts ? fmtPKR(routeCosts.total) : '—'} <small>{routeCosts ? 'Using current vehicle and expense settings' : 'Run a route and configure valid vehicle costs'}</small>
          </div>
          <div className="bars">
            {[42, 61, 48, 78, 58, 88, 67].map((v, i) => (
              <div key={i}>
                <i style={{ height: v + '%' }} />
                <small>{'MTWTFSS'[i]}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="eyebrow">NETWORK CONDITIONS</div>
          <h2>Traffic intensity</h2>
          <div className="traffic">
            <div className="ring">
              <b>{traffic === 'Light' ? 32 : traffic === 'Heavy' ? 84 : 58}%</b>
              <small>INTENSITY</small>
            </div>
            <div>
              <p>
                ● Light <b>25%</b>
              </p>
              <p>
                ● Moderate <b>50%</b>
              </p>
              <p>
                ● Heavy <b>25%</b>
              </p>
            </div>
          </div>
          <small className="muted">
            Illustrative profile only — no live traffic connection.
          </small>
        </section>
      </div>
      <div className="quick">
        <div>
          <b>Ready for the next dispatch?</b>
          <small>Manage destinations or calculate a new route.</small>
        </div>
        <button className="btn secondary" onClick={() => openForm()}>
          <Plus size={14} /> Add location
        </button>
        <button className="btn primary" onClick={optimize}>
          <Zap size={14} /> Estimate route
        </button>
      </div>
    </>
  );
  const locationsPage = (
    <>
      {heading(
        'NETWORK / DIRECTORY',
        'Delivery locations',
        <button className="btn primary" onClick={() => openForm()}>
          <Plus size={15} /> Add location
        </button>
      )}
      <div className="sim-banner">
        <Database size={14} /> LOCAL PROTOTYPE STORAGE{' '}
        <span>Changes are saved in this browser on this device.</span>
      </div>
      <div className="toolbar">
        <div className="searchbox">
          <Search size={15} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search locations or addresses"
          />
        </div>
        <button className="btn secondary" onClick={restore}>
          Load sample data
        </button>
        <button className="btn secondary" onClick={csv}>
          <Download size={14} /> Export CSV
        </button>
      </div>
      <div className="panel table-panel">
        <div className="table-summary">
          <b>{filtered.length} locations</b>
          <span>
            {deliveries.length} delivery points ·{' '}
            {warehouse ? '1 primary warehouse' : 'No warehouse defined'}
          </span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>LOCATION</th>
                <th>TYPE</th>
                <th>CUSTOMER</th><th>X / Y COORDINATES</th><th>PRIORITY</th><th>WEIGHT</th><th>TIME WINDOW</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id}>
                  <td>
                    <b>{p.name}</b>
                    <small>{p.address}</small>
                  </td>
                  <td>{p.customer || '—'}</td>
                  <td>
                    <span
                      className={
                        'type ' + (p.type === 'Warehouse' ? 'warehouse' : '')
                      }
                    >
                      {p.type}
                    </span>
                  </td>
                  <td className="mono">
                    {p.x.toFixed(2)}, {p.y.toFixed(2)}
                  </td>
                  <td>{p.priority || 'Normal'}</td><td className="mono">{(p.weight ?? 0).toFixed(1)} kg</td><td className="mono">{p.timeWindow || '—'}</td>
                  <td>
                    <button
                      className="icon-btn"
                      aria-label={'Edit ' + p.name}
                      onClick={() => openForm(p)}
                    >
                      ✎
                    </button>
                    <button
                      className="icon-btn danger"
                      aria-label={'Delete ' + p.name}
                      onClick={() => remove(p.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className="empty">
            <Search />
            <b>No matching locations</b>
            <small>Try a different search or add a destination.</small>
          </div>
        )}
      </div>
      <div className="info">
        X/Y are planar model coordinates in the selected distance units, not latitude/longitude or live GPS coordinates.
      </div>
    </>
  );
  const planner = (
    <>
      {heading('OPERATIONS / PLANNING', 'Route planner')}
      <section className="route-hero">
        <div className="route-hero-main">
          <div className="route-hero-icon"><Route size={23} /></div>
          <div className="route-hero-copy">
            <div className="route-hero-kicker">SMARTROUTE / FLEET INTELLIGENCE <span><Activity size={11} /> ROAD-BASED COSTING</span></div>
            <h2>Every route. <em>Every rupee.</em> In view.</h2>
            <p>Set your vehicle assumptions, plan the stops, then see a transparent cost story from the first kilometre to the last delivery.</p>
          </div>
        </div>
        <div className="route-hero-facts">
          <div><MapPin size={14} /><b>{selected.length}</b><span>stops selected</span></div>
          <div><Gauge size={14} /><b>{routeCosts ? routeCosts.distance.toFixed(1) + ' km' : 'Road data'}</b><span>{routeCosts ? 'route distance' : 'Google Maps'}</span></div>
          <div><Zap size={14} /><b>{Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType]) > 0 ? fmtPKR(Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType])) + '/L' : 'Set fuel price'}</b><span>{selectedVehicle.fuelType} · PKR</span></div>
        </div>
      </section>
      <section className="panel vehicle-config">
        <div className="vehicle-config-heading">
          <div className="vehicle-config-symbol"><Truck size={20} /></div>
          <div><div className="eyebrow">01 / VEHICLE AND COST CONFIGURATION</div><h2>Configure this delivery vehicle</h2></div>
          <span className="vehicle-config-badge"><Activity size={12} /> EDITABLE PROFILE</span>
        </div>
        <p className="muted">Illustrative consumption defaults are editable and are not guaranteed real-world figures. Prices and operating costs are stored in this browser.</p>
        <div className="form-grid vehicle-fields">
          <label><span className="field-label"><Truck size={13} /> Vehicle category</span>
            <select value={selectedVehicle.id} onChange={e => updateVehicleSettings({ selectedVehicle: e.target.value as VehicleId })}>
              {vehicleSettings.vehicles.map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.category}</option>)}
            </select>
          </label>
          <label><span className="field-label"><Zap size={13} /> Fuel type</span>
            <select value={selectedVehicle.fuelType} onChange={e => updateVehicle({ fuelType: e.target.value as FuelType })}>
              <option>Petrol</option><option>Diesel</option>
            </select>
          </label>
          <label><span className="field-label"><Gauge size={13} /> Fuel consumption (L/100 km)</span>
            <input type="number" min="0.01" step="0.1" value={selectedVehicle.consumption} onChange={e => updateVehicle({ consumption: e.target.value })} />
          </label>
          <label><span className="field-label"><Zap size={13} /> {selectedVehicle.fuelType} price (PKR/L)</span>
            <input type="number" min="0.01" step="0.01" placeholder="Enter current price" value={vehicleSettings.fuelPrices[selectedVehicle.fuelType]} onChange={e => updateVehicleSettings({ fuelPrices: { ...vehicleSettings.fuelPrices, [selectedVehicle.fuelType]: e.target.value } })} />
          </label>
          <label>Vehicle name (optional)
            <input value={selectedVehicle.name} onChange={e => updateVehicle({ name: e.target.value })} placeholder="Custom vehicle name" />
          </label>
          <label>Registration (optional)
            <input value={selectedVehicle.registration} onChange={e => updateVehicle({ registration: e.target.value })} placeholder="Registration number" />
          </label>
          <label>Capacity (kg, optional)
            <input type="number" min="0" step="0.1" value={selectedVehicle.capacityKg} onChange={e => updateVehicle({ capacityKg: e.target.value })} placeholder="Not specified" />
          </label>
          <label><span className="field-label"><Settings size={13} /> Maintenance (PKR/km)</span>
            <input type="number" min="0" step="0.01" value={selectedVehicle.maintenancePerKm} onChange={e => updateVehicle({ maintenancePerKm: e.target.value })} />
          </label>
          <label><span className="field-label"><Clock3 size={13} /> Driver cost (PKR/hour)</span>
            <input type="number" min="0" step="0.01" value={vehicleSettings.driverHourlyCost} onChange={e => updateVehicleSettings({ driverHourlyCost: e.target.value })} />
          </label>
          <label><span className="field-label"><Clock3 size={13} /> Service time per delivery (minutes)</span>
            <input type="number" min="0" step="1" value={vehicleSettings.serviceMinutesPerDelivery} onChange={e => updateVehicleSettings({ serviceMinutesPerDelivery: e.target.value })} />
          </label>
        </div>
        <div className="form-grid vehicle-fields objective-fields">
          <label>Objective for route candidate selection
            <select value={routeObjective} onChange={e => { setRouteObjective(e.target.value); setResult(null); setOptimizationResult(null); }}>
              <option value="shortest">Shortest distance</option><option value="fastest">Fastest travel time</option><option value="lowest-cost">Lowest estimated operating cost</option><option value="balanced">Balanced distance, time and cost</option>
            </select>
          </label>
          <label className="check-setting"><input type="checkbox" checked={returnToWarehouse} onChange={e => { setReturnToWarehouse(e.target.checked); setResult(null); setOptimizationResult(null); }} /> Return to warehouse</label>
        </div>
        <div className="eyebrow cost-subhead"><Activity size={12} /> OPTIONAL TRIP EXPENSES · ENABLE ONLY WHAT APPLIES</div>
        <div className="form-grid vehicle-fields cost-options">
          <label><span><input type="checkbox" checked={vehicleSettings.includeTolls} onChange={e => updateVehicleSettings({ includeTolls: e.target.checked })} /> Tolls (PKR/trip)</span><input type="number" min="0" step="0.01" value={vehicleSettings.tollCharges} onChange={e => updateVehicleSettings({ tollCharges: e.target.value })} /></label>
          <label><span><input type="checkbox" checked={vehicleSettings.includeLoading} onChange={e => updateVehicleSettings({ includeLoading: e.target.checked })} /> Loading/unloading (PKR/trip)</span><input type="number" min="0" step="0.01" value={vehicleSettings.loadingCharges} onChange={e => updateVehicleSettings({ loadingCharges: e.target.value })} /></label>
          <label><span><input type="checkbox" checked={vehicleSettings.includeParking} onChange={e => updateVehicleSettings({ includeParking: e.target.checked })} /> Parking (PKR/trip)</span><input type="number" min="0" step="0.01" value={vehicleSettings.parkingCharges} onChange={e => updateVehicleSettings({ parkingCharges: e.target.value })} /></label>
          <label><span><input type="checkbox" checked={vehicleSettings.includeOther} onChange={e => updateVehicleSettings({ includeOther: e.target.checked })} /> Other expenses (PKR/trip)</span><input type="number" min="0" step="0.01" value={vehicleSettings.otherExpenses} onChange={e => updateVehicleSettings({ otherExpenses: e.target.value })} /></label>
          <label><span><input type="checkbox" checked={vehicleSettings.includeFixed} onChange={e => updateVehicleSettings({ includeFixed: e.target.checked })} /> Fixed trip cost (PKR)</span><input type="number" min="0" step="0.01" value={vehicleSettings.fixedTripCost} onChange={e => updateVehicleSettings({ fixedTripCost: e.target.value })} /></label>
        </div>
        <div className="road selected-spec"><span><Truck size={13} /> Selected vehicle specification</span><b>{selectedVehicle.name.trim() || selectedVehicle.category} · {selectedVehicle.fuelType} · {selectedVehicle.consumption} L/100 km</b></div>
        <div className="road"><span>Configured fuel price</span><b>{Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType]) > 0 ? fmtPKR(Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType])) + '/L' : 'Enter a current ' + selectedVehicle.fuelType.toLowerCase() + ' price'}</b></div>
        {currentVehicleError && <div className="error-banner"><AlertCircle size={15}/>{currentVehicleError}</div>}
        {routeWeight > 0 && selectedVehicle.capacityKg.trim() && routeWeight > Number(selectedVehicle.capacityKg) && <div className="error-banner"><AlertCircle size={15}/>Selected delivery weight ({routeWeight.toFixed(1)} kg) exceeds this vehicle's configured capacity ({selectedVehicle.capacityKg} kg).</div>}
      </section>
      <div className="planner">
        <section className="panel">
          <div className="eyebrow">02 / DESTINATIONS</div>
          <h2>Choose delivery stops</h2>
          <p className="muted">Select one or more stops. An empty selection is not treated as all destinations.</p>
          {deliveries.map(p => (
            <label className="stop" key={p.id}>
              <input
                type="checkbox"
                checked={selected.includes(p.id)}
                onChange={e => {
                  setSelected(old => e.target.checked ? [...old, p.id] : old.filter(x => x !== p.id));
                  setResult(null); setOptimizationResult(null);
                }}
              />
              <span>
                <b>{p.name}</b>
                <small>{p.address}</small>
              </span>
              <i>{p.demand} u</i>
            </label>
          ))}
          <button className="btn primary full" onClick={optimize} disabled={routeBusy}>
            <Zap size={15} /> {routeBusy ? 'Calculating Google route…' : 'Calculate real Google Maps route'}
          </button>
          <small className="muted">Google road distances and traffic-aware duration estimates are used when Maps is configured. Route objectives select between the returned original and waypoint-optimized candidates; this is a heuristic, not a global optimum.</small>
          {routeError && <div className="error-banner"><AlertCircle size={15}/>{routeError}</div>}
        </section>
        <section className="panel">
          <div className="eyebrow">03 / GOOGLE MAPS ROAD VIEW</div>
          <h2>Real driving route</h2>
          {result?.polyline ? <GoogleRoadMap route={result} /> : <div className="empty"><Navigation /><b>Google Maps route not calculated yet</b><small>Calculate a route to load real roads, stop markers and route geometry.</small></div>}
          {result && (
            <div className="result-stats">
              <div>
                <small>DISTANCE</small>
                <b>{result.distance} km</b>
              </div>
              <div>
                <small>DURATION</small>
                <b>{Math.round(result.duration)} min</b>
              </div>
              <div>
                <small>COST</small>
                <b>{routeCosts ? fmtPKR(routeCosts.total) : 'Update vehicle costs'}</b>
              </div>
            </div>
          )}
        </section>
      </div>
      {result && (
        <section className="panel output">
          <div className="eyebrow">CALCULATION OUTPUT</div>
          <h2>Proposed stop sequence</h2>
          <div className="sequence">
            {result.order.map((id, i) => (
              <span key={id + '-' + i}>
                {i + 1}.{' '}
                {locations.find(p => p.id === id)?.name || 'Removed stop'}
                {i < result.order.length - 1 ? ' → ' : ''}
              </span>
            ))}
          </div>
          <div className="info">{result.method}. Distances and durations use Google road-route legs. Google traffic-aware durations are estimates, not guaranteed live traffic. {returnToWarehouse ? 'The return-to-warehouse leg is included.' : 'The route ends at the final delivery.'}</div>
        </section>
      )}
      {result && routeCosts && <>
        <section className="panel output">
          <div className="eyebrow">04 / VEHICLE COST SUMMARY</div>
          <h2>{selectedVehicle.name.trim() || selectedVehicle.category} · {selectedVehicle.fuelType}</h2>
          <div className="stats-grid three">
            {stat('Total estimated trip cost', fmtPKR(routeCosts.total), 'Configured expenses · PKR', Gauge)}
            {stat('Average cost per delivery', routeCosts.perDelivery === null ? '—' : fmtPKR(routeCosts.perDelivery), 'Average allocation across ' + selected.length + ' planned deliveries', Truck)}
            {stat('Fuel consumed', routeCosts.fuelLitres.toFixed(3) + ' L', fmtPKR(Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType])) + ' per litre', Activity)}
          </div>
          <div className="dashboard-grid">
            <div>
              <div className="road"><span>Fuel price / consumption</span><b>{fmtPKR(Number(vehicleSettings.fuelPrices[selectedVehicle.fuelType]))}/L · {selectedVehicle.consumption} L/100 km</b></div>
              <div className="road"><span>Total road distance</span><b>{routeCosts.distance.toFixed(3)} km</b></div>
              <div className="road"><span>Driving time / service time</span><b>{(routeCosts.drivingMinutes / 60).toFixed(2)} h / {(routeCosts.serviceMinutes / 60).toFixed(2)} h</b></div>
              <div className="road"><span>Planned deliveries</span><b>{selected.length}</b></div>
            </div>
            <div className="cost-breakdown">
              <div className="road"><span>Fuel</span><b>{fmtPKR(routeCosts.fuelCost)}</b></div>
              <div className="road"><span>Maintenance</span><b>{fmtPKR(routeCosts.maintenance)}</b></div>
              <div className="road"><span>Driver (driving + service time)</span><b>{fmtPKR(routeCosts.driver)}</b></div>
              <div className="road"><span>Tolls · loading · parking · other · fixed</span><b>{fmtPKR(routeCosts.tolls + routeCosts.loading + routeCosts.parking + routeCosts.other + routeCosts.fixed)}</b></div>
            </div>
          </div>
          <details className="leg-details cost-component-details">
            <summary>View full trip cost by component</summary>
            <div className="component-breakdown">
              <div><span>Fuel</span><b>{fmtPKR(routeCosts.fuelCost)}</b></div>
              <div><span>Maintenance</span><b>{fmtPKR(routeCosts.maintenance)}</b></div>
              <div><span>Driver · driving and service time</span><b>{fmtPKR(routeCosts.driver)}</b></div>
              <div><span>Tolls {vehicleSettings.includeTolls ? '· enabled' : '· disabled'}</span><b>{fmtPKR(routeCosts.tolls)}</b></div>
              <div><span>Loading/unloading {vehicleSettings.includeLoading ? '· enabled' : '· disabled'}</span><b>{fmtPKR(routeCosts.loading)}</b></div>
              <div><span>Parking {vehicleSettings.includeParking ? '· enabled' : '· disabled'}</span><b>{fmtPKR(routeCosts.parking)}</b></div>
              <div><span>Other expenses {vehicleSettings.includeOther ? '· enabled' : '· disabled'}</span><b>{fmtPKR(routeCosts.other)}</b></div>
              <div><span>Fixed trip cost {vehicleSettings.includeFixed ? '· enabled' : '· disabled'}</span><b>{fmtPKR(routeCosts.fixed)}</b></div>
              <div className="component-total"><span>Total estimated trip cost</span><b>{fmtPKR(routeCosts.total)}</b></div>
            </div>
          </details>
          <details className="leg-details">
            <summary>Detailed route-leg fuel breakdown</summary>
            <div className="table-scroll"><table><thead><tr><th>Route leg</th><th>Distance</th><th>Estimated time</th><th>Fuel</th><th>Fuel cost</th><th>Direct variable cost</th></tr></thead><tbody>
              {routeCosts.legs.map((leg, index) => <tr key={leg.fromId + '-' + leg.toId + '-' + index}><td>{leg.fromName} → {leg.toName}</td><td>{leg.distanceKm.toFixed(3)} km</td><td>{leg.durationMinutes.toFixed(1)} min</td><td>{(leg.fuelLitres || 0).toFixed(3)} L</td><td>{fmtPKR(leg.fuelCostPKR || 0)}</td><td>{fmtPKR(leg.directCostContribution)}</td></tr>)}
              <tr><th>Total</th><th>{routeCosts.distance.toFixed(3)} km</th><th>{routeCosts.drivingMinutes.toFixed(1)} min</th><th>{routeCosts.fuelLitres.toFixed(3)} L</th><th>{fmtPKR(routeCosts.fuelCost)}</th><th>{fmtPKR(routeCosts.fuelCost + routeCosts.maintenance + routeCosts.driver)}</th></tr>
            </tbody></table></div>
            <p className="muted">Average cost per delivery is total trip cost divided by the number of planned deliveries; it is not an individual invoice. Direct variable leg cost includes fuel, maintenance, and driving/service time. Trip-wide extras remain in the summary above to avoid arbitrary double allocation.</p>
          </details>
        </section>
        <section className="panel output">
          <div className="eyebrow">05 / VEHICLE COST COMPARISON</div>
          <h2>Same road route · configured vehicle assumptions</h2>
          <p className="muted">All vehicles use this route's road distance and estimated time. Separate petrol and diesel prices and each vehicle's configured consumption, maintenance, and capacity assumptions apply; carrying capacity is not assumed to be equivalent.</p>
          <div className="table-scroll"><table><thead><tr><th>Vehicle</th><th>Capacity / load</th><th>Fuel assumption</th><th>Fuel used</th><th>Fuel cost</th><th>Total operating cost</th><th>Cost/delivery</th></tr></thead><tbody>
            {vehicleSettings.vehicles.map(vehicle => {
              const price = Number(vehicleSettings.fuelPrices[vehicle.fuelType]);
              const consumption = Number(vehicle.consumption), maintenanceRate = Number(vehicle.maintenancePerKm);
              const comparable = Number.isFinite(price) && price > 0 && Number.isFinite(consumption) && consumption > 0 && Number.isFinite(maintenanceRate) && maintenanceRate >= 0
                ? calculateRouteCosts(result, vehicle, vehicleSettings, selected.length)
                : null;
              const overCapacity = vehicle.capacityKg.trim() !== '' && Number.isFinite(Number(vehicle.capacityKg)) && routeWeight > Number(vehicle.capacityKg);
              return <tr key={vehicle.id}><td>{vehicle.name.trim() || vehicle.category}{vehicle.id === selectedVehicle.id ? ' · selected' : ''}</td><td>{vehicle.capacityKg.trim() ? vehicle.capacityKg + ' kg' : 'Not specified'}{overCapacity && <span className="capacity-warning"> · load exceeds capacity</span>}</td><td>{vehicle.fuelType} · {vehicle.consumption} L/100 km · {Number.isFinite(price) && price > 0 ? fmtPKR(price) + '/L' : 'price not entered'}</td><td>{comparable ? comparable.fuelLitres.toFixed(3) + ' L' : '—'}</td><td>{comparable ? fmtPKR(comparable.fuelCost) : '—'}</td><td>{comparable ? fmtPKR(comparable.total) : '—'}</td><td>{comparable?.perDelivery === null || !comparable ? '—' : fmtPKR(comparable.perDelivery)}</td></tr>;
            })}
          </tbody></table></div>
        </section>
      </>}
    </>
  );
  const optimization = (
    <>
      {heading('MATHEMATICAL METHODS / ROUTING', 'Route optimization', <button className="btn primary" onClick={runOptimization}><Zap size={14} /> Run optimization</button>)}
      <div className="sim-banner">GOOGLE MAPS ROUTING <span>Uses actual Google road-route candidates and traffic-aware time estimates when configured. The selected objective chooses between the original and waypoint-optimized candidates; it does not prove a global optimum.</span></div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="eyebrow">GOOGLE ROUTE ENGINE</div><h2>Objective-based route candidate selection</h2>
          <div className="road"><span>Provider</span><b>Google Maps Routes API</b></div>
          <div className="road"><span>Travel mode</span><b>Driving · DRIVE</b></div>
          <div className="road"><span>Selected objective</span><b>{routeObjective.replace('-', ' ')}</b></div>
          <div className="road"><span>Vehicle cost assumptions</span><b>{selectedVehicle.category} · {selectedVehicle.fuelType} · {selectedVehicle.consumption} L/100 km</b></div>
          <div className="info">The app compares the selected-order route with Google's waypoint-optimized route using real road distances and durations. Lowest-cost and balanced modes score those two available candidates using your configured fuel, maintenance, and driver costs; balanced mode min-max normalizes distance, time, and cost and weights each equally (1/3). Neither searches all possible stop permutations. {returnToWarehouse ? 'Both candidates include the warehouse return.' : 'Both candidates end at the last delivery.'}</div>
          <button className="btn primary full" onClick={runOptimization} disabled={routeBusy}><Zap size={15} /> {routeBusy ? 'Optimizing with Google…' : 'Optimize real Google Maps route'}</button>
          {routeError && <div className="error-banner"><AlertCircle size={15}/>{routeError}</div>}
        </section>
        <section className="panel">
          <div className="eyebrow">SELECTED NETWORK</div><h2>Delivery stops ({selected.length})</h2>
          <p className="muted">Choose destinations in Route Planner first. Optimization uses only those stops.</p>
          <div className="road"><span>Warehouse</span><b>{warehouse?.name || 'Not configured'}</b></div>
          {deliveries.map(p => <label className="stop" key={p.id}><input type="checkbox" checked={selected.includes(p.id)} onChange={e => { setSelected(old => e.target.checked ? [...old, p.id] : old.filter(id => id !== p.id)); setResult(null); setOptimizationResult(null); }} /><span><b>{p.name}</b><small>{p.address}</small></span></label>)}
        </section>
      </div>
      {optimizationResult && <>
        <div className="stats-grid three">
          {stat('Distance before', optimizationResult.beforeDistance.toFixed(3), 'Original selected sequence · units', Route)}
          {stat('Distance after', optimizationResult.afterDistance.toFixed(3), 'Calculated optimized sequence · units', Target)}
          {stat('Objective improvement', optimizationResult.improvement.toFixed(2) + '%', optimizationResult.improvement >= 0 ? 'Measured against original objective' : 'Optimized objective is higher', Activity)}
        </div>
        <div className="dashboard-grid">
          <section className="panel"><div className="eyebrow">ROUTE SEQUENCE / BEFORE</div><h2>Original order</h2><div className="sequence">{optimizationResult.originalOrder.map((id, i) => <span key={id + i}>{i + 1}. {locations.find(p => p.id === id)?.name || id}{i < optimizationResult.originalOrder.length - 1 ? ' → ' : ''}</span>)}</div><div className="road"><span>Distance</span><b>{optimizationResult.beforeDistance.toFixed(3)} km</b></div><div className="road"><span>Estimated operating cost</span><b>{fmt(optimizationResult.beforeCost)}</b></div></section>
          <section className="panel"><div className="eyebrow">ROUTE SEQUENCE / AFTER</div><h2>Optimized order</h2><div className="sequence">{optimizationResult.optimizedOrder.map((id, i) => <span key={id + i}>{i + 1}. {locations.find(p => p.id === id)?.name || id}{i < optimizationResult.optimizedOrder.length - 1 ? ' → ' : ''}</span>)}</div><div className="road"><span>Distance</span><b>{optimizationResult.afterDistance.toFixed(3)} km</b></div><div className="road"><span>Estimated operating cost</span><b>{fmt(optimizationResult.afterCost)}</b></div></section>
        </div>
        <section className="panel"><div className="eyebrow">GOOGLE ROUTE COMPARISON</div><h2>{routeObjective.replace('-', ' ')} · before / selected</h2><div className="bars"><div><i style={{height: Math.max(4, optimizationResult.beforeObjective / Math.max(optimizationResult.beforeObjective, optimizationResult.afterObjective, 1) * 100) + '%'}} /><small>BEFORE</small></div><div><i style={{height: Math.max(4, optimizationResult.afterObjective / Math.max(optimizationResult.beforeObjective, optimizationResult.afterObjective, 1) * 100) + '%'}} /><small>SELECTED</small></div></div><div className="road"><span>Google travel time before</span><b>{(optimizationResult.beforeDuration ?? optimizationResult.beforeObjective).toFixed(1)} min</b></div><div className="road"><span>Google travel time selected</span><b>{(optimizationResult.afterDuration ?? optimizationResult.afterObjective).toFixed(1)} min</b></div><div className="road"><span>Selected route cost</span><b>{fmt(optimizationResult.afterCost)}</b></div><div className="info">{optimizationResult.algorithm}. Improvement is computed for the chosen objective; negative, zero, or unavailable improvements are not represented as a gain.</div></section>
        <section className="panel"><div className="eyebrow">GOOGLE MAPS NETWORK</div><h2>Optimized road route</h2><GoogleRoadMap route={optimizationResult.googleRoute} /></section>
        <section className="panel"><div className="eyebrow">OPTIMIZATION HISTORY</div><h2>Objective by accepted iteration</h2>{optimizationResult.history.map(h => <div className="road" key={h.iteration}><span>Iteration {h.iteration}</span><b>{h.objective.toFixed(4)}</b></div>)}{!optimizationResult.history.length && <div className="empty">No improving 2-opt swaps were needed for this route.</div>}</section>
      </>}
      {!optimizationResult && <section className="panel"><div className="empty"><GitBranch /><b>Optimization has not been run for the current settings.</b><small>Choose stops, configure weights, and run the engine to calculate a verified comparison.</small></div></section>}
    </>
  );
  const math = (kind: 'lab' | 'double' | 'triple') => {
    const lab = kind === 'lab',
      dbl = kind === 'double';
    return (
      <>
        {heading(
          'MATHEMATICAL WORKSPACE / FOUNDATION',
          lab
            ? 'Calculus laboratory'
            : dbl
              ? 'Double integrals'
              : 'Triple integrals'
        )}
        <div className="math-hero">
          <div>
            <span>MODULE FOUNDATION · STAGE 01</span>
            <h2>
              {lab
                ? 'Model the cost surface.'
                : dbl
                  ? 'Accumulate cost over an area.'
                  : 'Integrate density through volume.'}
            </h2>
            <p>
              {lab
                ? 'A modular workspace for multivariable delivery-cost functions. Partial derivatives, gradients, and constrained optimisation are planned next.'
                : dbl
                  ? 'Set up a two-dimensional region and cost-density function. Numerical quadrature and region-bound controls are planned next.'
                  : 'Represent a three-dimensional service region with spatial density. Triple-integration methods are planned next.'}
            </p>
          </div>
          <strong>
            {lab ? 'C(x, y, z)' : dbl ? '∬R f(x, y) dA' : '∭V ρ(x, y, z) dV'}
          </strong>
        </div>
        <div className="dashboard-grid">
          <section className="panel">
            <div className="eyebrow">MODEL VARIABLES</div>
            <h2>
              {lab
                ? 'Candidate model inputs'
                : dbl
                  ? 'Region parameters'
                  : 'Volume parameters'}
            </h2>
            {(lab
              ? [
                  ['x', 'Travel distance', 'km'],
                  ['y', 'Delivery demand', 'units'],
                  ['z', 'Traffic factor', 'index'],
                ]
              : dbl
                ? [
                    ['x', 'East–west coordinate', 'km'],
                    ['y', 'North–south coordinate', 'km'],
                    ['f', 'Cost density', 'PKR / km²'],
                  ]
                : [
                    ['x, y', 'Horizontal coordinates', 'km'],
                    ['z', 'Service layer', 'km'],
                    ['ρ', 'Logistics density', 'units / km³'],
                  ]
            ).map(v => (
              <div className="variable" key={v[0]}>
                <code>{v[0]}</code>
                <b>{v[1]}</b>
                <small>{v[2]}</small>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="eyebrow">IMPLEMENTATION ROADMAP</div>
            <h2>Module status</h2>
            {[
              'Definitions and notation',
              'Input and domain validation',
              'Numerical solver',
              'Result visualisation',
            ].map((s, i) => (
              <div className="road" key={s}>
                <b>{i + 1 < 2 ? '✓' : String(i + 1).padStart(2, '0')}</b>
                <span>{s}</span>
                <small>
                  {i === 0 ? 'Foundation defined' : 'Planned next stage'}
                </small>
              </div>
            ))}
          </section>
        </div>
        <div className="info">
          This is a structured foundation, not an active symbolic or numerical
          calculus solver. No unverified mathematical result is displayed.
        </div>
      </>
    );
  };
  const visualization = (
    <>
      {heading('SPATIAL ANALYTICS / STUDIO', '3D visualization studio')}
      <div className="sim-banner">COORDINATE MODEL <span>All markers and route geometry use the same planar X/Y units as the route calculator; this is not a street map or live GPS view.</span></div>
      <section className="panel">
        <div className="eyebrow">DELIVERY NETWORK / PLANAR X-Y</div>
        <h2>Interactive route geometry</h2>
        <Map points={locations} routeOrder={optimizationResult?.optimizedOrder || result?.order || []} />
        <div className="stats-grid three">
          {stat('Warehouse', warehouse ? warehouse.name : 'Not configured', 'Origin node', Database)}
          {stat('Destinations', String(deliveries.length), 'Available delivery nodes', MapPin)}
          {stat('Selected', String(selected.length), 'Current route selection', Route)}
        </div>
        <div className="info">The map-style view plots the stored X/Y coordinates and draws the latest calculated route when available. Rotate and inspect mathematical surfaces in the Calculus, Double Integral and Triple Integral modules.</div>
      </section>
    </>
  );

  const results = (
    <>
      {heading('INSIGHTS / COMPUTATION LOG', 'Mathematical results')}
      <section className="panel">
        <div className="eyebrow">LATEST ROUTE ESTIMATE</div>
        <h2>{result ? 'Calculation available' : 'No calculation recorded'}</h2>
        {result ? (
          <>
            <div className="stats-grid three">
              {stat(
                'Distance',
                result.distance + ' km',
                'Google road distance',
                Route
              )}
              {stat(
                'Duration',
                Math.round(result.duration) + ' min',
                'Traffic-aware driving-time estimate',
                Clock3
              )}
              {stat('Cost', routeCosts ? fmt(routeCosts.total) : 'Update vehicle inputs', 'Current configured operating-cost model', Gauge)}
            </div>
            <div className="result-detail">
              <p>
                Method <b>{result.method}</b>
              </p>
              <p>
                Last run <b>{lastRun}</b>
              </p>
              <p>
                Calculation API{' '}
                <b>{apiState === 'online' ? 'Backend' : 'Browser fallback'}</b>
              </p>
              <p>
                Route closure <b>Return to warehouse</b>
              </p>
            </div>
          </>
        ) : (
          <div className="empty">
            <Calculator />
            <b>Nothing to report yet</b>
            <button className="btn primary" onClick={() => go('Route Planner')}>
              Open route planner
            </button>
          </div>
        )}
      </section>
    </>
  );
  const reports = (
    <>
      {heading('INSIGHTS / EXPORTS', 'Reports & data', <button className="btn primary" onClick={exportPdf}><Download size={14}/> Print / Save PDF report</button>)}
      <div className="dashboard-grid">
        <section className="panel">
          <div className="eyebrow">NETWORK DIRECTORY</div><h2>Location register</h2>
          <p className="muted">Export all delivery addresses, coordinates, location types, priorities, package weights, time windows and demand units.</p>
          <button className="btn secondary" onClick={csv}><Download size={14}/> Download locations CSV</button>
        </section>
        <section className="panel">
          <div className="eyebrow">ROUTE COMPUTATION</div><h2>Route summary</h2>
          <p className="muted">{result ? 'A route estimate is available.' : 'No route estimate generated yet.'}</p>
          <button className="btn secondary" onClick={() => go('Mathematical Results')}>View results →</button>
          <div className="road"><span>Optimized route</span><b>{optimizationResult ? optimizationResult.afterDistance.toFixed(3)+' units' : 'Not run'}</b></div>
        </section>
      </div>
      <section className="panel">
        <div className="eyebrow">MATHEMATICAL CALCULATION ARCHIVE</div><h2>Latest saved calculations</h2>
        {(['calculus','double','triple'] as const).map((kind) => {
          let data: Record<string, unknown> | null = null;
          try { data = JSON.parse(localStorage.getItem('sr.math.'+kind) || 'null') as Record<string, unknown> | null; } catch { data = null; }
          return <div className="road" key={kind}><span>{kind==='calculus'?'Partial derivatives & gradient':kind==='double'?'Double integral':'Triple integral'}</span><b>{data ? String(data.formula)+' · Result '+String(data.result ?? data.value ?? 'available') : 'No saved calculation yet'}</b></div>;
        })}
        <div className="info">Calculation snapshots are stored in this browser and are included in the printable report when available.</div>
      </section>
      <section className="panel">
        <div className="eyebrow">WORKSPACE SNAPSHOT</div>
        {[
          ['Saved locations', locations.length],['Delivery destinations', deliveries.length],['Primary warehouse', warehouse?.name || 'Not defined'],
          ['Persistence', 'Browser local storage'],['Data classification', 'Synthetic / user-entered']
        ].map(r => <div className="road" key={String(r[0])}><span>{r[0]}</span><b>{r[1]}</b></div>)}
      </section>
    </>
  );

  const settings = (
    <>
      {heading('SYSTEM / PREFERENCES', 'Workspace settings')}
      <div className="dashboard-grid">
        <section className="panel">
          <div className="eyebrow">PLANNING MODEL</div>
          <h2>Route assumptions</h2>
          <label className="setting">
            Cost per kilometre (PKR)
            <input
              type="number"
              min="1"
              value={rate}
              onChange={e => setRate(e.target.value)}
            />
          </label>
          <label className="setting">
            Average speed (km/h)
            <input
              type="number"
              min="1"
              value={speed}
              onChange={e => setSpeed(e.target.value)}
            />
          </label>
          <label className="setting">
            Illustrative traffic profile
            <select value={traffic} onChange={e => setTraffic(e.target.value)}>
              <option>Light</option>
              <option>Balanced</option>
              <option>Heavy</option>
            </select>
          </label>
          <div className="info">
            Traffic profile is illustrative; it does not connect to live
            traffic.
          </div>
        </section>
        <section className="panel">
          <div className="eyebrow">INTERFACE</div>
          <h2>Display preferences</h2>
          <div className="road">
            <span>Dark command theme</span>
            <button className="btn secondary" onClick={() => setDark(v => !v)}>
              {dark ? 'On' : 'Off'}
            </button>
          </div>
          <div className="road">
            <span>Operational notifications</span>
            <button
              className="btn secondary"
              onClick={() => setNotifications(v => !v)}
            >
              {notifications ? 'On' : 'Off'}
            </button>
          </div>
          <div className="info">
            Locations and preferences persist in this browser only.
          </div>
          <button className="btn secondary" onClick={restore}>
            Restore sample workspace
          </button>
        </section>
      </div>
    </>
  );
  const content =
    page === 'Dashboard'
      ? dashboard
      : page === 'Delivery Locations'
        ? locationsPage
        : page === 'Route Planner'
          ? planner
          : page === 'Route Optimization'
            ? optimization
            : page === 'Calculus Laboratory'
              ? <CalculusLab />
              : page === 'Double Integrals'
                ? <DoubleIntegralLab />
                : page === 'Triple Integrals'
                  ? <TripleIntegralLab />
                  : page === '3D Visualization Studio'
                    ? visualization
                    : page === 'Mathematical Results'
                      ? results
                      : page === 'Reports'
                        ? reports
                        : settings;
  return (
    <div className={'app-shell ' + (dark ? 'dark' : 'light')}>
      <aside
        className={
          'sidebar ' +
          (collapsed ? 'collapsed ' : '') +
          (mobile ? 'mobile-open' : '')
        }
      >
        <div className="brand">
          <span className="brand-mark">
            <Navigation size={19} />
          </span>
          {!collapsed && (
            <div>
              <b>
                SMARTROUTE <i>3D</i>
              </b>
              <small>LOGISTICS INTELLIGENCE</small>
            </div>
          )}
          <button
            className="icon-btn collapse"
            onClick={() => setCollapsed(v => !v)}
          >
            <PanelLeftClose size={16} />
          </button>
        </div>
        <div className="workspace">WORKSPACE</div>
        <nav>
          {['OPERATIONS', 'MATHEMATICS', 'INSIGHTS', 'SYSTEM'].map(g => (
            <div className="nav-group" key={g}>
              <small>{!collapsed && g}</small>
              {nav
                .filter(n => n.group === g)
                .map(n => (
                  <button
                    key={n.label}
                    title={collapsed ? n.label : undefined}
                    className={'nav-item ' + (page === n.label ? 'active' : '')}
                    onClick={() => go(n.label)}
                  >
                    <n.icon size={17} />
                    {!collapsed && n.label}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          ● <span>System operational</span>
          <small>v0.1.0 · FOUNDATION</small>
        </div>
      </aside>
      {mobile && <button className="scrim" onClick={() => setMobile(false)} />}
      <main>
        <header className="topbar">
          <div className="top-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMobile(v => !v)}
            >
              <Menu size={19} />
            </button>
            <span>
              WORKSPACE <ChevronRight size={13} /> <b>{page.toUpperCase()}</b>
            </span>
          </div>
          <div className="top-actions">
            <div className="top-search">
              <Search size={14} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') go('Delivery Locations');
                }}
                placeholder="Search workspace..."
              />
            </div>
            <small className={'api-state ' + apiState}>
              ●{' '}
              {apiState === 'online'
                ? 'API CONNECTED'
                : apiState === 'local'
                  ? 'LOCAL MODE'
                  : 'CONNECTING'}
            </small>
            <button
              className="icon-btn"
              onClick={() =>
                toast(
                  notifications
                    ? 'You are all caught up.'
                    : 'Notifications are disabled.'
                )
              }
            >
              <Bell size={17} />
            </button>
            <button className="icon-btn" onClick={() => setDark(v => !v)}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <div className="profile">
              <b>OP</b>
              <span>
                Operator<small>Workspace admin</small>
              </span>
            </div>
          </div>
        </header>
        <div className="content">
          {content}
          <footer>
            SMARTROUTE 3D · BUILT FOR LOGISTICS MATHEMATICS{' '}
            <span>
              ●{' '}
              {apiState === 'online'
                ? 'BACKEND AVAILABLE'
                : 'BROWSER PROTOTYPE MODE'}{' '}
              · NO LIVE TRAFFIC
            </span>
          </footer>
        </div>
      </main>
      {notice && (
        <div className="toast">
          <Check size={15} />
          {notice}
          <button onClick={() => setNotice('')}>
            <X size={14} />
          </button>
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(false)}>
          <form
            className="modal"
            onSubmit={save}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">NETWORK DIRECTORY</div>
                <h2>{editing ? 'Edit location' : 'Add location'}</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModal(false)}
              >
                <X />
              </button>
            </div>
            <label>
              Location name
              <input
                required
                maxLength={80}
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>Customer name<input maxLength={100} value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value })} /></label>
            <label>
              Street address
              <input
                required
                maxLength={180}
                value={form.address}
                onChange={e => setForm({ ...form, address: e.target.value })}
              />
            </label>
            <div className="form-grid">
              <label>
                X coordinate
                <input required type="number" step="any" min="-100000" max="100000"
                  value={form.lat}
                  onChange={e => setForm({ ...form, lat: e.target.value })}
                />
              </label>
              <label>
                Y coordinate
                <input required type="number" step="any" min="-100000" max="100000"
                  value={form.lng}
                  onChange={e => setForm({ ...form, lng: e.target.value })}
                />
              </label>
              <label>
                Location type
                <select
                  value={form.type}
                  onChange={e =>
                    setForm({
                      ...form,
                      type: e.target.value as 'Warehouse' | 'Delivery',
                    })
                  }
                >
                  <option>Delivery</option>
                  <option>Warehouse</option>
                </select>
              </label>
              <label>Delivery priority<select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value as 'Low' | 'Normal' | 'High' | 'Urgent' })}><option>Low</option><option>Normal</option><option>High</option><option>Urgent</option></select></label>
              <label>Package weight (kg)<input type="number" min="0" max="100000" step="0.1" required value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} /></label>
              <label>Delivery time window<input required maxLength={40} value={form.timeWindow} onChange={e => setForm({ ...form, timeWindow: e.target.value })} /></label>
              <label>
                Demand (units)
                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={form.demand}
                  onChange={e => setForm({ ...form, demand: e.target.value })}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn primary">
                <Check size={14} /> Save location
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
export default App;
