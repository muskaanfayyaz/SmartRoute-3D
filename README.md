# SmartRoute 3D

**Intelligent Delivery Route & Mathematical Optimization System**

SmartRoute 3D is a university project that applies multivariable calculus and numerical methods to delivery planning. It combines delivery-location management, route estimation and optimization, interactive mathematical laboratories, and 3D visualizations in a responsive web application.

> **Model note:** The included Karachi delivery locations are sample data. Mathematical route calculations use planar X/Y coordinates and configured assumptions; simulated traffic factors are not live traffic data. Google Maps route calculations use the Google Routes API when configured.

## Project team

| Role | Name | Student ID |
|---|---|---|
| Project Lead | Muskaan Fayyaz | F25BSE007 |
| Team Member | Musfirah Muqaddas | F25BSE023 |

## Features

### Delivery planning

- Manage warehouse and delivery locations, including coordinates, customer, demand, priority, package weight, and time window.
- Select delivery stops and calculate a road route from the saved warehouse with Google Maps, including distance, duration, cost estimate, route geometry, and stop markers.
- Compare the original and optimized Google route order.
- Configure one of four editable vehicle profiles, separate manually entered petrol/diesel prices, fuel consumption, capacity, and operating costs. Vehicle assumptions persist in browser `localStorage`.
- Review trip fuel, maintenance, driver, and optional expense totals, per-leg road distance/time/fuel/cost, average cost per delivery, and same-route vehicle comparisons.
- Save locations, route selections, settings, and calculation snapshots in browser `localStorage`.

### Route optimization

- **Nearest Neighbor + 2-opt:** construct a route greedily, then improve its sequence with 2-opt exchanges.
- **Dijkstra shortest-path sequence:** repeatedly choose the next delivery using shortest-path objective cost in a complete graph.
- Compare route distance, weighted objective, estimated cost, and optimization progress.
- Configure objective weights, fuel rate, traffic assumptions, iteration limit, and whether to return to the warehouse.
- Select shortest-distance, fastest-time, lowest-estimated-cost, or balanced scoring for the original and Google waypoint-optimized road-route candidates. These candidate comparisons do not guarantee a globally optimal route.

The route objective is:

```text
J = α · Distance + β · TrafficCost + γ · FuelCost
```

In the optimization graph, locations are connected by weighted Euclidean-distance edges. Traffic multipliers are deterministic model assumptions, not real-time traffic measurements. These heuristics are useful for demonstrating optimization concepts; they do not guarantee a globally optimal traveling-salesperson tour.

### Multivariable calculus laboratory

Explore time-dependent fields, evaluate analytical partial derivatives, compare them with central finite differences, and inspect gradient magnitude, directional derivatives, contour plots, and a 3D surface.

Available fields include:

| Model | Function |
|---|---|
| Delivery cost density | `F(x,y,t) = a x² + b y² + c t + dxy` |
| Traffic intensity | `F(x,y,t) = a sin(x/2) + b cos(y/2) + ct + d sin(xy/8)` |
| Delivery demand density | `F(x,y,t) = a exp(-((x-d)²+(y-c)²)/b)(1 + 0.08t)` |
| Fuel consumption density | `F(x,y,t) = a√(x²+y²+1) + bt + cxy` |

### Numerical integration and visualization

- **Double Integrals:** integrate over rectangular or triangular regions using composite midpoint, trapezoidal, or 2D Simpson rules. Includes a known-answer verification model, refinement-based error estimate, and surface/contour visualization.
- **Triple Integrals:** numerically integrate over 3D bounds with midpoint and composite trapezoidal methods. Includes exact verification, absolute and relative error reporting, evaluation counts, and 3D slice visualization. The third variable can represent time in the traffic model.
- **3D Visualization Studio:** explore spatial delivery and route data.
- **Mathematical Results and Reports:** review saved calculations and export a printable technical report using the browser's print dialog. Location data can also be exported as CSV.

## Technology

- React 19 and TypeScript
- Vite 8
- Tailwind CSS 3
- Lucide icons
- AppDeploy client and server SDKs for application API access
- Google Routes API and Maps JavaScript API for configured road routing and maps

## Repository layout

```text
.
├── README.md
├── SmartRoute_3D_Project_Report.docx
└── source/
    ├── backend/
    │   ├── index.ts                 # Health, route estimate/optimization, Google routes
    │   ├── realtime.ts              # Realtime connection lifecycle
    │   └── realtime-subscribers.ts  # Entity subscription routes and notifications
    ├── src/
    │   ├── App.tsx                  # Application pages and calculation logic
    │   ├── index.css                # Application styles
    │   └── main.tsx                 # React entry point
    ├── tests/
    │   └── tests.json               # End-to-end test scenarios
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── tsconfig.json
    └── vite.config.ts
```

See the [project report](./SmartRoute_3D_Project_Report.docx) for the accompanying university project documentation.

## Getting started

### Requirements

- Node.js compatible with the installed Vite version (Vite 8 requires a current supported Node.js release).
- npm.
- An AppDeploy environment for the application API and backend SDK integration.
- Google Maps configuration only if you want to use Google road routing and map rendering.

### Install and run the frontend

From the repository root:

```bash
cd source
npm install
npm run dev
```

Vite starts the development server and prints its local URL. To create and preview a production build:

```bash
npm run build
npm run preview
```

The frontend imports `@appdeploy/client`, and the backend imports `@appdeploy/sdk`; these are provided by the AppDeploy application environment rather than listed as standalone npm dependencies in this project. The API routes in `source/backend/` must be deployed or otherwise made available through that environment for backend-backed features to work. Without the API, the interface can still use its browser-local sample data and local calculations, but route API requests and backend status will not be available.

### Deployment

Deploy this project through an AppDeploy environment so both the frontend SDK and backend API routes are available:

1. Connect the GitHub repository and set the application root to `source/`.
2. Use `npm run build` as the build command and `dist/` as the static output directory.
3. Ensure the AppDeploy backend deploys the handlers in `source/backend/` alongside the frontend. The frontend calls these APIs using `/api/...`.
4. Configure the Google Maps secrets described below, then deploy and test the live URL.

A static-only host can serve the built UI, but it will not provide the AppDeploy SDK or backend routes. Hosting elsewhere requires adapting those integrations and deploying equivalent `/api/...` endpoints.

### Google Maps setup

To enable Google road routes and map rendering:

1. Configure both `GOOGLE_MAPS_BROWSER_KEY` and `GOOGLE_MAPS_ROUTES_API_KEY` secrets in the AppDeploy environment. Do not commit API keys to this repository.
2. Enable the Google Routes API and Maps JavaScript API for the associated Google Cloud project, with billing enabled as required by Google.
3. Restrict the browser key to the Maps JavaScript API and deployed site's referrers. Restrict the server key to the Routes API and, where supported, the backend's outbound IP addresses.
4. Deploy the backend routes and open **Route Planner**. The UI reports a configuration/provider error when routing is unavailable.

The route planner requires a configured warehouse, at least one selected delivery with an address, and supports up to 25 delivery waypoints per Google route.

## Using the application

1. Start at **Dashboard** to review the sample delivery network.
2. Use **Delivery Locations** to add or edit the warehouse and delivery points. X/Y coordinates drive the mathematical models; street addresses are used for Google road routing.
3. In **Route Planner**, select delivery stops and calculate the Google road route. Update assumptions in **Settings** as needed.
4. In **Route Optimization**, select Nearest Neighbor + 2-opt or Dijkstra and compare the resulting sequence and objective values.
5. Explore **Calculus Laboratory**, **Double Integrals**, **Triple Integrals**, and **3D Visualization Studio** to adjust models and numerical settings.
6. Review saved results in **Mathematical Results** and **Reports**. The printable report can be saved as PDF from the browser print dialog.

## Backend API

The backend exposes the following application endpoints:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Check route optimization service availability. |
| `POST` | `/api/route/estimate` | Estimate a warehouse-first route from X/Y coordinates. |
| `POST` | `/api/route/optimize` | Run Nearest Neighbor + 2-opt or Dijkstra sequence optimization. |
| `GET` | `/api/google/maps-config` | Check whether the Google Maps browser key is configured. |
| `POST` | `/api/google/routes` | Calculate original and waypoint-optimized road routes with Google Routes API. |
| `POST` | `/api/subscriptions` | Subscribe a realtime connection to an entity. |
| `POST` | `/api/subscriptions/remove` | Remove an entity subscription. |

The route estimate and optimization endpoints validate the warehouse, delivery locations, coordinate ranges, and optimization assumptions. Google routes additionally require valid addresses and an active Google API configuration.

## Testing

`source/tests/tests.json` defines end-to-end scenarios for route planning and optimization, derivative verification, double and triple integral verification, responsive behavior, persistence, and report export. Run these scenarios in the project's configured test environment.

The repository does not currently define an npm `test` script.

## Limitations

- Sample coordinates and delivery data are illustrative and should not be treated as verified geographic data.
- Local route optimization uses Euclidean X/Y distances and deterministic synthetic traffic multipliers. It does not model a real road network or live traffic.
- Google route features require the appropriate AppDeploy backend and Google Cloud APIs and may be subject to Google usage limits and billing.
- User data and calculation snapshots are stored in the current browser's local storage; they are not synchronized across devices.

## License

No license is currently specified. All rights and reuse permissions remain with the project authors unless a license is added.
