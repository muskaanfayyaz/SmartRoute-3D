type ApiResult = { statusCode: number; body: unknown };
type RouteContext = { body: unknown };
type RouteHandler = (context: RouteContext) => Promise<ApiResult>;

const json = (body: unknown, statusCode = 200): ApiResult => ({ statusCode, body });
const error = (message: string, statusCode = 500): ApiResult => ({ statusCode, body: { error: message } });

type Point = { id: string; x: number; y: number; type: 'Warehouse' | 'Delivery' };
type Weights = { alpha: number; beta: number; gamma: number };
type Edge = { to: string; distance: number; trafficMultiplier: number };
const euclidean = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

function edgeTraffic(a: Point, b: Point, base: number) {
  const signal = Math.abs(Math.round(a.x * 17 + a.y * 11 + b.x * 7 + b.y * 13)) % 5;
  return base * (1 + signal * 0.06);
}

function buildGraph(points: Point[], traffic: number) {
  const graph = new Map<string, Edge[]>();
  points.forEach(p => graph.set(p.id, []));
  let edgeCount = 0;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const a = points[i], b = points[j], d = euclidean(a, b), factor = edgeTraffic(a, b, traffic);
      graph.get(a.id)!.push({ to: b.id, distance: d, trafficMultiplier: factor });
      graph.get(b.id)!.push({ to: a.id, distance: d, trafficMultiplier: factor });
      edgeCount++;
    }
  }
  return { graph, edgeCount };
}

function shortestPath(graph: Map<string, Edge[]>, points: Map<string, Point>, start: string, end: string, weights: Weights, fuelRate: number) {
  const distances = new Map<string, number>(), previous = new Map<string, string>(), visited = new Set<string>();
  for (const id of graph.keys()) distances.set(id, Infinity);
  distances.set(start, 0);
  while (visited.size < graph.size) {
    let current: string | undefined, best = Infinity;
    for (const [id, value] of distances) if (!visited.has(id) && value < best) { best = value; current = id; }
    if (!current || !Number.isFinite(best)) break;
    if (current === end) break;
    visited.add(current);
    for (const edge of graph.get(current) || []) {
      if (visited.has(edge.to)) continue;
      const trafficCost = edge.distance * (edge.trafficMultiplier - 1);
      const fuelCost = edge.distance * fuelRate;
      const cost = weights.alpha * edge.distance + weights.beta * trafficCost + weights.gamma * fuelCost;
      if (best + cost < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, best + cost);
        previous.set(edge.to, current);
      }
    }
  }
  if (start !== end && !previous.has(end)) throw new Error('No connected path exists between selected locations.');
  const path = [end];
  while (path[0] !== start) {
    const parent = previous.get(path[0]);
    if (!parent) throw new Error('Unable to reconstruct the shortest path.');
    path.unshift(parent);
  }
  return { path, objective: distances.get(end) ?? 0 };
}

function routeMetrics(order: string[], points: Map<string, Point>, graph: Map<string, Edge[]>, weights: Weights, fuelRate: number, returnHome: boolean) {
  const route = returnHome ? [...order, order[0]] : order.slice();
  let distance = 0, trafficCost = 0, fuelCost = 0, objective = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = points.get(route[i])!, b = points.get(route[i + 1])!;
    const edge = (graph.get(a.id) || []).find(e => e.to === b.id);
    if (!edge) throw new Error('A route edge is missing from the network graph.');
    const traffic = edge.distance * (edge.trafficMultiplier - 1);
    const fuel = edge.distance * fuelRate;
    distance += edge.distance; trafficCost += traffic; fuelCost += fuel;
    objective += weights.alpha * edge.distance + weights.beta * traffic + weights.gamma * fuel;
  }
  return { distance, trafficCost, fuelCost, objective };
}

function twoOpt(order: string[], points: Map<string, Point>, graph: Map<string, Edge[]>, weights: Weights, fuelRate: number, returnHome: boolean, limit: number) {
  let best = order.slice(), current = routeMetrics(best, points, graph, weights, fuelRate, returnHome), iterations = 0;
  const history: { iteration: number; objective: number }[] = [];
  let improved = true;
  while (improved && iterations < limit) {
    improved = false;
    for (let i = 1; i < best.length - 1 && iterations < limit; i++) {
      for (let k = i + 1; k < best.length && iterations < limit; k++) {
        iterations++;
        const candidate = [...best.slice(0, i), ...best.slice(i, k + 1).reverse(), ...best.slice(k + 1)];
        const metrics = routeMetrics(candidate, points, graph, weights, fuelRate, returnHome);
        if (metrics.objective + 1e-9 < current.objective) {
          best = candidate; current = metrics; improved = true;
          history.push({ iteration: iterations, objective: +current.objective.toFixed(6) });
          break;
        }
      }
      if (improved) break;
    }
  }
  return { order: best, iterations, history };
}

function nearestNeighbour(ids: string[], points: Map<string, Point>, graph: Map<string, Edge[]>, weights: Weights, fuelRate: number) {
  const remaining = new Set(ids.slice(1)), order = [ids[0]];
  while (remaining.size) {
    const current = order[order.length - 1];
    let chosen = '', best = Infinity;
    for (const id of remaining) {
      const edge = (graph.get(current) || []).find(e => e.to === id);
      if (!edge) continue;
      const cost = weights.alpha * edge.distance + weights.beta * edge.distance * (edge.trafficMultiplier - 1) + weights.gamma * edge.distance * fuelRate;
      if (cost < best) { best = cost; chosen = id; }
    }
    if (!chosen) throw new Error('The graph is disconnected.');
    order.push(chosen); remaining.delete(chosen);
  }
  return order;
}

export const handler: Record<string, RouteHandler[]> = {
  'GET /api/health': [async () => json({ status: 'ok', mode: 'route-optimization-engine' })],
  'POST /api/route/estimate': [async ({ body }) => {
    const payload = body as { locations?: Point[]; fuelCostPerUnit?: number; averageSpeed?: number; trafficMultiplier?: number; handlingCost?: number };
    const points = payload?.locations;
    const fuel = payload?.fuelCostPerUnit ?? 92, speed = payload?.averageSpeed ?? 28, traffic = payload?.trafficMultiplier ?? 1, handling = payload?.handlingCost ?? 35;
    if (!Array.isArray(points) || points.length < 2 || points.length > 101) return error('Select a warehouse and at least one delivery destination.', 400);
    if (![fuel, speed, traffic, handling].every(Number.isFinite) || fuel <= 0 || speed <= 0 || traffic < 0.1 || traffic > 10 || handling < 0) return error('Invalid route assumptions.', 400);
    if (points.some(p => !p || typeof p.id !== 'string' || !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > 100000 || Math.abs(p.y) > 100000)) return error('Invalid point or coordinates.', 400);
    const hubs = points.filter(p => p.type === 'Warehouse');
    if (hubs.length !== 1 || !points.some(p => p.type === 'Delivery')) return error('Exactly one warehouse and at least one delivery are required.', 400);
    const hub = hubs[0], remaining = points.filter(p => p.id !== hub.id), order = [hub.id], segments: number[] = [];
    let current = hub;
    while (remaining.length) { let best = 0; for (let i = 1; i < remaining.length; i++) if (euclidean(current, remaining[i]) < euclidean(current, remaining[best])) best = i; const next = remaining.splice(best, 1)[0]; segments.push(euclidean(current, next)); order.push(next.id); current = next; }
    segments.push(euclidean(current, hub)); order.push(hub.id);
    const total = segments.reduce((sum, v) => sum + v, 0), stops = points.filter(p => p.type === 'Delivery').length;
    return json({ order, segments: segments.map(v => +v.toFixed(3)), distance: +total.toFixed(3), duration: +((total / speed) * 60 * traffic + stops * 7).toFixed(1), cost: +(total * fuel * traffic + stops * handling).toFixed(2), method: 'Nearest-neighbour heuristic · Euclidean X/Y' });
  }],
  'POST /api/route/optimize': [async ({ body }) => {
    const payload = body as { locations?: Point[]; algorithm?: string; returnToWarehouse?: boolean; weights?: Weights; fuelRate?: number; trafficFactor?: number; handlingCost?: number; maxIterations?: number };
    const points = payload?.locations, weights = payload?.weights ?? { alpha: 1, beta: 0.5, gamma: 0.25 };
    const fuelRate = payload?.fuelRate ?? 1, traffic = payload?.trafficFactor ?? 1, handling = payload?.handlingCost ?? 35, limit = payload?.maxIterations ?? 100;
    if (!Array.isArray(points) || points.length < 2 || points.length > 51) return error('Provide one warehouse and between one and fifty delivery destinations.', 400);
    if (points.some(p => !p || typeof p.id !== 'string' || !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > 100000 || Math.abs(p.y) > 100000 || !['Warehouse', 'Delivery'].includes(p.type))) return error('Invalid location or X/Y coordinates.', 400);
    if (new Set(points.map(p => p.id)).size !== points.length) return error('Location IDs must be unique.', 400);
    if (![weights.alpha, weights.beta, weights.gamma, fuelRate, traffic, handling, limit].every(Number.isFinite) || weights.alpha < 0 || weights.beta < 0 || weights.gamma < 0 || weights.alpha + weights.beta + weights.gamma <= 0 || fuelRate <= 0 || traffic < 0.1 || traffic > 10 || handling < 0 || !Number.isInteger(limit) || limit < 1 || limit > 5000) return error('Invalid objective weights or optimization settings.', 400);
    const hubs = points.filter(p => p.type === 'Warehouse'), deliveries = points.filter(p => p.type === 'Delivery');
    if (hubs.length !== 1 || deliveries.length === 0) return error('Exactly one warehouse and at least one delivery are required.', 400);
    if (payload?.algorithm !== 'nn-2opt' && payload?.algorithm !== 'dijkstra') return error('Choose a supported optimization algorithm.', 400);
    const { graph, edgeCount } = buildGraph(points, traffic), pointMap = new Map(points.map(p => [p.id, p]));
    const originalOrder = [hubs[0].id, ...deliveries.map(p => p.id)];
    const before = routeMetrics(originalOrder, pointMap, graph, weights, fuelRate, Boolean(payload.returnToWarehouse));
    let optimizedOrder: string[], iterations = 0, history: { iteration: number; objective: number }[] = [], dijkstraPaths: string[][] = [];
    if (payload.algorithm === 'nn-2opt') {
      const initial = nearestNeighbour(originalOrder, pointMap, graph, weights, fuelRate);
      const improved = twoOpt(initial, pointMap, graph, weights, fuelRate, Boolean(payload.returnToWarehouse), limit);
      optimizedOrder = improved.order; iterations = improved.iterations; history = improved.history;
    } else {
      const remaining = new Set(originalOrder.slice(1)), route = [hubs[0].id];
      let current = hubs[0].id;
      while (remaining.size) {
        let choice = '', best = Infinity, bestPath: string[] = [];
        for (const id of remaining) {
          const shortest = shortestPath(graph, pointMap, current, id, weights, fuelRate);
          if (shortest.objective < best) { best = shortest.objective; choice = id; bestPath = shortest.path; }
        }
        if (!choice) return error('No reachable delivery location.', 400);
        dijkstraPaths.push(bestPath); route.push(choice); remaining.delete(choice); current = choice;
      }
      if (payload.returnToWarehouse) dijkstraPaths.push(shortestPath(graph, pointMap, current, hubs[0].id, weights, fuelRate).path);
      optimizedOrder = route;
      iterations = points.length * (points.length - 1) / 2;
    }
    const after = routeMetrics(optimizedOrder, pointMap, graph, weights, fuelRate, Boolean(payload.returnToWarehouse));
    const stopsVisited = optimizedOrder.slice(1);
    if (stopsVisited.length !== deliveries.length || new Set(stopsVisited).size !== deliveries.length || deliveries.some(p => !stopsVisited.includes(p.id)) || optimizedOrder[0] !== hubs[0].id) return error('Route validation failed: destinations must be visited exactly once from the warehouse.', 500);
    const beforeCost = before.distance * fuelRate * traffic + deliveries.length * handling;
    const afterCost = after.distance * fuelRate * traffic + deliveries.length * handling;
    const improvement = before.objective <= 0 ? 0 : ((before.objective - after.objective) / before.objective) * 100;
    return json({
      algorithm: payload.algorithm === 'nn-2opt' ? 'Nearest Neighbor + 2-opt' : 'Dijkstra shortest-path sequence',
      originalOrder, optimizedOrder, beforeDistance: +before.distance.toFixed(3), afterDistance: +after.distance.toFixed(3),
      beforeObjective: +before.objective.toFixed(6), afterObjective: +after.objective.toFixed(6),
      beforeCost: +beforeCost.toFixed(2), afterCost: +afterCost.toFixed(2), improvement: +improvement.toFixed(2),
      iterations, history, dijkstraPaths, edgeCount,
    });
  }],

  'GET /api/google/maps-config': [async () => {
    const browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY;
    return json({ configured: Boolean(browserKey), ...(browserKey ? { browserKey } : {}) });
  }],
  'POST /api/google/routes': [async ({ body }) => {
    const payload = body as { origin?: { name:string; address?:string; lat?:number; lng?:number }; locations?: { id:string; name:string; address:string; packages?:number; serviceMinutes?:number }[]; returnToWarehouse?:boolean; departureTime?:string; costs?: { fuelPricePerLitre:number; fuelConsumptionLPer100Km:number; driverHourlyCost:number; vehicleCostPerKm:number; handlingCostPerPackage:number; tollCharges?:number; loadingUnloadingCharges?:number; parkingCharges?:number; otherExpenses?:number; fixedTripCost:number } };
    const origin=payload?.origin, stops=payload?.locations, costs=payload?.costs;
    if(!origin||(!origin.address?.trim()&&!(Number.isFinite(origin.lat)&&Number.isFinite(origin.lng))))return error('A valid starting warehouse or vehicle location is required.',400);
    if(!Array.isArray(stops)||stops.length<1||stops.length>25)return error('Select between one and twenty-five delivery orders.',400);
    if(stops.some(p=>!p||typeof p.id!=='string'||!p.name?.trim()||!p.address?.trim()||(p.serviceMinutes!==undefined&&(!Number.isFinite(p.serviceMinutes)||p.serviceMinutes<0))||(p.packages!==undefined&&(!Number.isFinite(p.packages)||p.packages<0)))||new Set(stops.map(p=>p.id)).size!==stops.length)return error('Each delivery needs a unique ID, customer name, address, and non-negative service/package values.',400);
    if(!costs||Object.values(costs).some(v=>!Number.isFinite(v)||v<0)||costs.fuelPricePerLitre<=0||costs.fuelConsumptionLPer100Km<=0)return error('Fuel price and consumption must be positive; operating costs must be zero or greater.',400);
    if(payload.departureTime&&!Number.isFinite(Date.parse(payload.departureTime)))return error('Departure date and time are invalid.',400);
    const key = process.env.GOOGLE_MAPS_ROUTES_API_KEY;
    if (!key) return error('Google Routes API key is not configured on the backend.', 503);
    const originWaypoint=origin.lat!==undefined&&origin.lng!==undefined?{location:{latLng:{latitude:origin.lat,longitude:origin.lng}}}:{address:origin.address};
    const returnHome=payload.returnToWarehouse!==false, fixedLast=returnHome?undefined:stops[stops.length-1], candidates=fixedLast?stops.filter(p=>p.id!==fixedLast.id):stops;
    const compute=async(optimize:boolean)=>{
      const response=await fetch('https://routes.googleapis.com/directions/v2:computeRoutes',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.duration,routes.legs.startLocation.latLng,routes.legs.endLocation.latLng,routes.optimizedIntermediateWaypointIndex'},body:JSON.stringify({origin:originWaypoint,destination:fixedLast?{address:fixedLast.address}:originWaypoint,intermediates:candidates.map(p=>({address:p.address})),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',optimizeWaypointOrder:optimize,departureTime:payload.departureTime,languageCode:'en',regionCode:'PK',units:'METRIC'})});
      const data=await response.json() as {error?:{message?:string};routes?:{distanceMeters?:number;duration?:string;polyline?:{encodedPolyline?:string};optimizedIntermediateWaypointIndex?:number[];legs?:{distanceMeters?:number;duration?:string;startLocation?:{latLng?:{latitude?:number;longitude?:number}};endLocation?:{latLng?:{latitude?:number;longitude?:number}}}[]}[]};
      if(!response.ok)throw new Error(data.error?.message||'Google Routes API HTTP '+response.status);
      const route=data.routes?.[0];if(!route||!Number.isFinite(route.distanceMeters)||!route.duration||!route.legs?.length)throw new Error('Google Maps returned no complete road route. Verify addresses and API configuration.');
      const routeLegs = route.legs;
      const idx=optimize?route.optimizedIntermediateWaypointIndex:candidates.map((_,i)=>i);
      if(!Array.isArray(idx)||idx.length!==candidates.length)throw new Error('Google Maps did not return a complete waypoint sequence.');
      const ordered=idx.map(i=>candidates[i]).filter(Boolean);if(ordered.length!==candidates.length)throw new Error('Google returned an invalid stop sequence.');
      const finalStops=fixedLast?[...ordered,fixedLast]:ordered;
      const legs: {fromId:string;toId:string;fromName:string;toName:string;distanceKm:number;durationMinutes:number;arrivalTime?:string;serviceMinutes?:number;fuelLitres:number;fuelCostPKR:number}[] = routeLegs.map((leg,i)=>({fromId:i===0?'start':finalStops[i-1]?.id||'start',toId:finalStops[i]?.id||'start',fromName:i===0?origin.name:finalStops[i-1]?.name||origin.name,toName:finalStops[i]?.name||origin.name,distanceKm:(leg.distanceMeters||0)/1000,durationMinutes:Number.parseFloat(String(leg.duration||'0s').replace('s',''))/60, fuelLitres:0, fuelCostPKR:0}));
      const distanceKm=legs.reduce((sum,leg)=>sum+leg.distanceKm,0),minutes=legs.reduce((sum,leg)=>sum+leg.durationMinutes,0);
      const service=finalStops.reduce((sum,p)=>sum+Math.max(0,Number(p.serviceMinutes||0)),0);
      legs.forEach(leg=>{leg.fuelLitres=leg.distanceKm*costs.fuelConsumptionLPer100Km/100;leg.fuelCostPKR=leg.fuelLitres*costs.fuelPricePerLitre;});
      const fuelLitres=legs.reduce((sum,leg)=>sum+leg.fuelLitres,0),fuel=legs.reduce((sum,leg)=>sum+leg.fuelCostPKR,0);
      const vehicle=distanceKm*costs.vehicleCostPerKm,driver=(minutes+service)/60*costs.driverHourlyCost;
      const tolls=costs.tollCharges||0,loading=costs.loadingUnloadingCharges===undefined?finalStops.reduce((sum,p)=>sum+Math.max(1,Number(p.packages||1)),0)*costs.handlingCostPerPackage:costs.loadingUnloadingCharges;
      const parking=costs.parkingCharges||0,other=costs.otherExpenses||0,total=fuel+driver+vehicle+tolls+loading+parking+other+costs.fixedTripCost;
      let arrival=payload.departureTime?Date.parse(payload.departureTime):Date.now();
      legs.forEach((leg,i)=>{arrival+=leg.durationMinutes*60000;const stop=finalStops[i];if(stop){leg.arrivalTime=new Date(arrival).toISOString();leg.serviceMinutes=Math.max(0,Number(stop.serviceMinutes||0));arrival+=leg.serviceMinutes*60000;}});
      const originPos=routeLegs[0]?.startLocation?.latLng;
      const markers: {id:string;name:string;type:'Warehouse'|'Delivery';lat:number;lng:number}[]=[{id:'start',name:origin.name,type:'Warehouse',lat:originPos?.latitude??origin.lat??0,lng:originPos?.longitude??origin.lng??0}];
      finalStops.forEach((stop,i)=>{const pos=routeLegs[i]?.endLocation?.latLng;if(pos&&Number.isFinite(pos.latitude)&&Number.isFinite(pos.longitude))markers.push({id:stop.id,name:stop.name,type:'Delivery',lat:pos.latitude!,lng:pos.longitude!});});
      return {order:['start',...finalStops.map(p=>p.id),...(returnHome?['start']:[])],distanceKm:+distanceKm.toFixed(3),durationMinutes:+minutes.toFixed(1),serviceMinutes:+service.toFixed(1),totalDeliveryMinutes:+(minutes+service).toFixed(1),costPKR:+total.toFixed(2),fuelLitres:+fuelLitres.toFixed(3),costBreakdown:{fuel:+fuel.toFixed(2),driver:+driver.toFixed(2),maintenance:+vehicle.toFixed(2),tolls:+tolls.toFixed(2),loading:+loading.toFixed(2),parking:+parking.toFixed(2),other:+other.toFixed(2),fixed:+costs.fixedTripCost.toFixed(2)},encodedPolyline:route.polyline?.encodedPolyline||'',markers,legs,arrivalTime:new Date(arrival).toISOString()};
    };
    try{const [original,optimized]=await Promise.all([compute(false),compute(true)]);return json({provider:'Google Maps Routes API · TRAFFIC_AWARE',originAddress:origin.address||'',destinationAddress:returnHome?origin.address:stops[stops.length-1].address,original,optimized});}
    catch(err){return error(err instanceof Error?err.message:'Google Maps route calculation failed.',502);}
  }],
};
