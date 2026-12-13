# Weather and dollar data sources for the sidebar widgets

Checked on 2026-11-23. Every endpoint below was called with `curl` on that day, unless the text says otherwise. The site shows ads, so every source must allow **commercial use**. The server refreshes each widget about every 30 minutes (about 48 calls a day per source).

## Summary

**Weather widget**

- **Primary: SMN open data files** (Servicio Meteorológico Nacional). It is the official Argentine source and needs no key. It has a real station in the city ("Santiago del Estero" / "SANTIAGO_DEL_ESTERO_AERO"). The sky text is already in Spanish ("Cubierto"). The SMN data policy puts its open data under CC BY 2.5 Argentina and quotes "incluso comercialmente". We must credit SMN. Current conditions come from the hourly "estado del tiempo" file. Today's high and low must be computed from the 5-day forecast file (3-hour steps).
- **Fallback: MET Norway Locationforecast.** A government service with no key and no sign-up. CC BY 4.0 / NLOD 2.0, so commercial use is fine with credit. Two limits: it needs an identifying `User-Agent` with real contact info, and for places outside the Nordic region you must not repeat the same request more often than every 3 hours. It gives model data, not station data.
- **Not usable for free: Open-Meteo.** Its free API is non-commercial only, and its terms list "websites or apps that ... display advertisements" as commercial use.

**Dollar widget**

- **Primary: DolarApi.com** `GET /v1/dolares`. No key. One call returns oficial and blue, buy and sell. The maintainer says commercial use with ads is fine. We must cite "DolarApi https://dolarapi.com". The blue number is scraped from DolarHoy.com.
- **Fallback: Bluelytics** `GET /v2/latest`. No key. Run by a different person, with different upstream sources (Ámbito, El Cronista, La Nación). Its docs say the API "has no use terms".
- **Not suitable: BCRA API.** It has no blue rate and no retail buy/sell price. Its legal notice also forbids use "con fines comerciales, publicitarios" without permission.

Both dollar sources are run by one volunteer each, have no SLA, and scrape media sites. Keep the last good value and show its time.

---

## Weather sources

### SMN open data (Servicio Meteorológico Nacional, Argentina)

**Endpoints (no key):**

- Current conditions, all stations, latest file (a zip with one `.txt`):
  `curl -s "https://ssl.smn.gob.ar/dpd/zipopendata.php?dato=tiepre" -o tiepre.zip`
  Same data, unzipped, by date: `https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=observaciones/tiepre20261123.txt`
  Real line for our city:
  `Santiago del Estero;23-noviembre-2026;19:00;Cubierto;10 km;29;34.3; 78;Oeste  3;978.8 /`
  (station; date; time; sky; visibility; temp °C; heat index; humidity %; wind; pressure). The file is ISO-8859-1 and semicolon-separated.
- 5-day forecast, all locations (zip): `https://ssl.smn.gob.ar/dpd/zipopendata.php?dato=pron5d`. The block `SANTIAGO_DEL_ESTERO_AERO` has temperature, wind and rain every 3 hours (00, 03, … 21 Hs). Today's high/low = max/min of today's rows. The file header says: "Producto basado en un modelo de pronóstico numérico del tiempo, por lo tanto puede diferir del pronostico emitido por el SMN". It has no sky/condition column.
- Hourly observations (`dato=datohorario`) gave **yesterday's** file (`datohorario20261122.txt`), so it is not useful for "today".

**What did not work:**

- `https://ws.smn.gob.ar/map_items/weather` and `/map_items/forecast/1` (the JSON feed many hobby projects use) returned **HTTP 503** twice.
- `https://ws1.smn.gob.ar/v1/weather/location/4889` (the API behind smn.gob.ar) returned **401 Unauthorized**. It needs a token from the website. Do not build on it.
- `https://www.smn.gob.ar/descarga-de-datos`, the official landing page for these files, returns 402/403 to automated clients (Cloudflare). I could not read its page text. The file URLs above come from the national catalog: [datos.gob.ar, SMN datasets](https://datos.gob.ar/dataset?organization=smn) ([CKAN API record](https://datos.gob.ar/api/3/action/package_show?id=estado-del-tiempo-presente) links to `zipopendata.php?dato=tiepre` and names smn.gob.ar/descarga-de-datos as the landing page).

**Key / sign-up:** none. Plain `curl` (default User-Agent) got HTTP 200.

**Rate limits:** none published that I could find. Responses carry `cache-control: max-age=60/180`. 48 calls a day is very light. Since the data changes once an hour, you could poll less.

**License, commercial use, attribution:** SMN Disposición 25/2022 approves the "Política de Datos del SMN" ([Boletín Oficial, 22/02/2022](https://www.boletinoficial.gob.ar/detalleAviso/primera/257879/20220222); the annex IF-2022-12826402-APN-SMN#MD is downloadable from that page). Annex, section 4.A "Datos Abiertos":

> "Estos son datos que el SMN tiene disponibles en la web de acceso libre y gratuito. […] el SMN comparte sus contenidos bajo la licencia Creative Commons Atribución 2.5 Argentina, la cual compromete a los usuarios a atribuir al SMN como fuente en caso de hacer públicos los datos."

Appendix I.2.5 quotes the license: "Adaptar: remezclar, transformar y construir a partir del material para cualquier propósito, **incluso comercialmente**." So commercial use is allowed, and **credit to SMN is required** (for example "Fuente: SMN", with a link). Caveat: the datos.gob.ar record leaves the license field empty. The license comes only from the Disposición, which does not list each dataset by name.

**Data freshness:** the current-conditions file updates every hour (at 19:16 local time the file had the 19:00 reading). The forecast file is daily. Its publish time is not stated.

**Reliability:** a national government agency (Ministerio de Defensa). The open-data files worked. The JSON feed (`ws.smn.gob.ar`) was down. That shows SMN's unofficial endpoints break without notice. There is no status page and no SLA. The format is plain text, so a format change would break our parser without warning.

### MET Norway Locationforecast (api.met.no)

**Endpoint (no key):**
`curl -A "<your-app>/1.0 <your-site-or-contact-url>" "https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=-27.795&lon=-64.262"`
Response: GeoJSON. `timeseries[0].data.instant.details.air_temperature` (current-hour forecast), `next_1_hours.summary.symbol_code` (for example `partlycloudy_day`), and `next_6_hours.details.air_temperature_max/min` (in `/complete` only, not `/compact`).

**Key / sign-up:** none. You **must** send an identifying User-Agent. A request with an empty UA got **403**. The [Terms of Service](https://api.met.no/doc/TermsOfService) say: "All requests must (if possible) include an identifying User Agent-string (UA) in the request with the application/domain name […] You should also include a company email address or a link to the company website". Fake or random strings get a permanent ban. Use the site's own domain and contact page. I did not invent one here.

**Rate limits:** under 20 requests/second in total ([ToS](https://api.met.no/doc/TermsOfService)). The stricter rule is in the [Locationforecast docs](https://api.met.no/weatherapi/locationforecast/2.0/documentation): "Data for locations in the Nordic region are updated every hour; for the rest of the world every 6 hours. […] Identical requests should not be repeated more often than every 30 mins for the Nordic region, or **every 3rd hour for the rest of the world**." So 48 calls a day for one point breaks the docs. Poll every 3 hours (8 a day) and use `If-Modified-Since`. Note: the response's `Expires` header said 30 minutes. The docs ask for 3 hours.

**License:** [License page](https://api.met.no/doc/License): "all data and products are licensed under the Norwegian Licence for Open Government Data (NLOD) 2.0 and Creative Commons 4.0 BY International licences. Credit should be given to […] MET Norway". Suggested text: «Data from MET Norway». Commercial use is not forbidden. CC BY 4.0 allows it. You may not use the name "Yr" or its logo. The weather icons are MIT-licensed.

**Data freshness:** model forecast, updated every 6 hours outside the Nordics. "Current" temperature is a forecast value, not a measurement.

**Reliability:** run by the Norwegian Meteorological Institute (government). Versioned API since 2007. Deprecations are announced (status 203). The ToS says: "There are no guarantees of delivery regarding this service, or possibilities to obtain an SLA."

**High/low caveat:** the timeseries starts at the current hour, so this morning's hours are gone in the afternoon. To show today's real high and low you must keep the earlier values yourself. Or show the next 6-hour or 12-hour max/min instead.

### Open-Meteo

**Endpoint (no key), worked:**
`https://api.open-meteo.com/v1/forecast?latitude=-27.7951&longitude=-64.2615&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=America%2FArgentina%2FCordoba&forecast_days=1`
→ `current.temperature_2m: 27.8`, `daily.temperature_2m_max: [29.9]`, `min: [20.7]`, WMO `weather_code`. This is exactly the shape we need, in one call.

**Commercial use: not allowed on the free API.** [Terms](https://open-meteo.com/en/terms): "You may only use the free API services for non-commercial purposes." and "the following examples are considered commercial use: Websites or apps that have subscriptions or display advertisements." Paid plans allow commercial use ([pricing](https://open-meteo.com/en/pricing): Standard = 1M calls/month). The price is not in the page's static HTML, so I could not read it.

**Limits (free):** "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute" ([terms](https://open-meteo.com/en/terms)). Response headers confirm `X-RateLimit-Limit: 600`, window 60 s. **License:** CC BY 4.0. **Reliability:** OpenMeteo GmbH (Switzerland). Open source, [AGPL-3.0, since 2021, last push 2026-11-23](https://github.com/open-meteo/open-meteo). Status page: status.open-meteo.com. The free tier has no uptime promise. Self-hosting is possible but is a large job.

### OpenWeatherMap (OpenWeather) free plan

**Endpoint (needs key):** `https://api.openweathermap.org/data/2.5/weather?lat=-27.795&lon=-64.262&units=metric&lang=es&appid=KEY`. Without a key it returns 401.
**Key / sign-up:** yes (account).
**Limits:** "60 API calls/minute, 1,000,000 calls/month" ([price page](https://openweathermap.org/price)). 48/day fits.
**Commercial use and license:** [full-price page](https://openweathermap.org/full-price): "All automated self-service plans are provided under the ODbL (Open Database License). Commercial use is allowed." Attribution is "Required" on every plan: "Visible attribution to OpenWeather in your application or service".
**Catch, no daily high/low on the free current endpoint:** `main.temp_min/temp_max` is "Minimum temperature at the moment. This is minimal currently observed temperature (within large megalopolises and urban areas)" ([docs](https://openweathermap.org/api/current)). That is not today's low. You would need a second call to the free 3-hour/5-day forecast. Or use One Call 3.0, which "is included in the 'One Call API' subscription only. This separate subscription includes 1,000 calls/day for free" ([docs](https://openweathermap.org/api/one-call-3)). I did not check whether that subscription asks for a payment card.
**Reliability:** commercial company (UK). The free plan shows "Availability 95.0%" in the full-price table.

### WeatherAPI.com free plan

**Endpoint (needs key):** `https://api.weatherapi.com/v1/forecast.json?key=KEY&q=-27.795,-64.262&days=1&lang=es`. One call gives `current` plus `forecast.forecastday[0].day.maxtemp_c/mintemp_c`. Without a key: error 1002. Docs say condition text is available "in 40 languages with the … lang parameter" ([docs](https://www.weatherapi.com/docs/)). I did not open the language list.
**Key / sign-up:** yes. "No credit card" ([pricing](https://www.weatherapi.com/pricing.aspx)).
**Limits:** 100,000 calls/month, 10 requests/second on Free ([pricing](https://www.weatherapi.com/pricing.aspx)). 48/day fits.
**Commercial use:** allowed. Pricing: "Free covers light use, including commercial apps." [Terms](https://www.weatherapi.com/terms.aspx): "You may access, view and make copies of the data in the API for your personal or commercial use […] (a single API key/subscription may be used in respect of one online or mobile application/service only)".
**Attribution:** required on Free. Terms: "If you are a Free API user then for all uses of the data, you will credit WeatherAPI.com by name or brand logo as the source of the data."
**Caching rule:** terms: "current conditions data — maximum 60 minutes; forecast data — maximum 24 hours". A 30-minute refresh is fine.
**Reliability:** Zoomash Ltd (UK). Free plan uptime listed as 95.5% ([pricing](https://www.weatherapi.com/pricing.aspx)). The SLA applies to paid plans. Data update frequency: not found in primary docs.

### Visual Crossing (extra option)

Not called (needs a key). From the [plans page](https://www.visualcrossing.com/weather-data-editions/): the Free plan has "1,000 records/day". "A single 15-day forecast query counts as a single Query Result". The "Commercial use" row is "✔ Yes" for every plan, including Free. Attribution is required on Free ("Weather Data Provided by Visual Crossing", with a link). The plans table is hard to read as text, so check the column match before relying on it. Company: Visual Crossing Corporation (US).

---

## Dollar sources

### DolarApi.com

**Endpoints (no key):**

- `curl https://dolarapi.com/v1/dolares` → array with `oficial`, `blue`, `bolsa`, `contadoconliqui`, `mayorista`, `cripto`, `tarjeta`.
- `curl https://dolarapi.com/v1/dolares/blue` →
  `{"moneda":"USD","casa":"blue","nombre":"Blue","compra":1655,"venta":1675,"fechaActualizacion":"2026-11-23T21:03:00.000Z"}`
- `/v1/dolares/oficial` → `compra 1550, venta 1600, fechaActualizacion 2026-11-20T18:55:00.000Z`.
- The same API also serves Ámbito's numbers: `/v1/ambito/dolares/blue`, `/v1/ambito/dolares/oficial` ([docs index](https://dolarapi.com/docs/argentina/index.md)).
- Health check: `/v1/estado` → `{"estado":"Disponible"}`.

**Key / sign-up:** none. CORS open (`access-control-allow-origin: *`).

**Limits:** [Uso de los datos](https://dolarapi.com/docs/uso.html) (updated 15 Oct 2026): "No hay un máximo numérico de consultas. Conviene conservar una copia local y no repetir la misma consulta en un bucle. **Una consulta cada 3 horas y por serie es una medida adecuada.**" 48 calls a day is allowed, but it is 6× the suggested pace. One call to `/v1/dolares` every 1–3 hours matches the guidance better. 20 fast calls in a row all returned 200.

**License and commercial use:** same page: "El código está bajo la licencia MIT. Esa licencia cubre el programa. No cubre las series." "Se puede consultar la API y usar las respuestas. […] **Una publicación que use estos datos tiene que citar el servicio.** Cita: DolarApi https://dolarapi.com". "Parte de las series proviene de terceros. Recomendamos citar también la fuente original." A site with ads asked exactly our question in [issue #84](https://github.com/enzonotario/dolarapi.com/issues/84) (2026-11-16). The owner answered: "Es de libre uso, todo permitido." The [Aviso Legal](https://dolarapi.com/docs/legal.html) gives no accuracy guarantee and says the service may be "modificar, suspender o interrumpir … en cualquier momento sin previo aviso".

**Data freshness:** the owner says "los valores se actualizan cada 1hr, y hay una caché de 3hr" ([issue #42](https://github.com/enzonotario/dolarapi.com/issues/42), 2025). Again "cada 1hr" in [issue #54](https://github.com/enzonotario/dolarapi.com/issues/54). Note: blue's `fechaActualizacion` said 23 Nov 21:03 UTC, but Ámbito dated the same 1655/1675 value "20/11/2026 - 18:55". So the timestamp seems to be when DolarHoy's page was read, not when the price last moved. Oficial and mayorista still showed 20 Nov. There was no trading on Mon 23 Nov at the time of the check (I did not verify the holiday calendar).

**Where the blue comes from:** the [README](https://github.com/enzonotario/dolarapi.com) says: "Consulta la página [DolarHoy](https://dolarhoy.com/) y determina los valores". The scraper reads `https://dolarhoy.com/` paths `/cotizaciondolarblue` and `/cotizaciondolaroficial` ([constantes.ar.js](https://github.com/enzonotario/dolarapi.com/blob/main/cron/ar/constantes.ar.js)). The DolarHoy footer says: "Los cuadros mostrados en este sitio son elaborados sobre la base de los datos de público acceso […] y constituyen propiedad intelectual amparada por la Ley N°11.723" ([dolarhoy.com](https://dolarhoy.com/)). So the upstream claims rights over its tables. DolarApi says it does not change third-party licenses.

**Reliability:** one maintainer (Enzo Notario). Repo created 2023-01-04, MIT, 767 stars, last push 2026-11-23 ([GitHub](https://github.com/enzonotario/dolarapi.com)). Commits are mostly an automated `actions-user`. The cron workflow is `workflow_dispatch` only ([cron.yml](https://github.com/enzonotario/dolarapi.com/blob/main/.github/workflows/cron.yml)), so something outside the repo triggers it. I could not see how often. Past problems: frozen values and a failed cron ([#54](https://github.com/enzonotario/dolarapi.com/issues/54), [#60](https://github.com/enzonotario/dolarapi.com/issues/60)), fixed within hours. Served through Cloudflare. No SLA. No status page except `/v1/estado`.

### Bluelytics

**Endpoint (no key):** `curl https://api.bluelytics.com.ar/v2/latest` →
`{"oficial":{"value_avg":1574.50,"value_sell":1601.00,"value_buy":1548.00},"blue":{"value_avg":1665.00,"value_sell":1675.00,"value_buy":1655.00},"oficial_euro":{…},"blue_euro":{…},"last_update":"2026-11-23T19:15:12.572-03:00"}`

**Key / sign-up:** none. Response header `cache-control: public, max-age=30`.

**Limits:** none published. 48/day is light.

**Terms:** the site's API page text (from the open-source frontend, [en_US.json](https://github.com/Bluelytics/bluelytics_frontend/blob/master/app/locale/en_US.json)): "The API exposed has no use terms, and doesn't require authentication". No license is set on the API repo. No attribution is required, but crediting "Bluelytics" is polite.

**Where the blue comes from:** the scraper ([bluescraper/src](https://github.com/Bluelytics/bluescraper/tree/master/src), AGPL-3.0) reads Ámbito (`https://mercados.ambito.com/dolar/informal/variacion`), La Nación (`/tema/dolar-blue-tid67294/`) and El Cronista (`MercadosOnline/moneda.html?id=ARSB`). Oficial comes from Ámbito (`/dolar/oficial/variacion`). The scrapers only run on weekdays from 10 to 23 h. How the three blue values are combined is in a database view (`dolar_latest`) that is not in the public repos. Not verified. The "About" text says: "i only scrape the dollar values available at other websites".

**Data freshness:** same caveat as DolarApi. `last_update` was 19:15 today, but the value is Friday's. The cron interval is not in the repo.

**Reliability:** one person (Pablo Seibelt per the About text). Running since 2014 (scraper repo created 2014-02-06). Last code changes: scraper 2024-09-03 ("Fix scrapers"), API 2023-11-04. Low activity. One earlier commit was "disable la nacion" (2024-07), which shows that scrapers break. No status page, no SLA.

### ArgentinaDatos (argentinadatos.com)

**Endpoints (no key):** `https://api.argentinadatos.com/v1/cotizaciones/dolares/blue/2026/11/23` → `{"casa":"blue","compra":1655,"venta":1675,"fecha":"2026-11-23"}`. `/v1/cotizaciones/dolares/blue` returns the **whole history** (527 KB). Do not poll that.

**Fit:** it is a **daily historical** series, updated once a day at "22:10 UTC (19:10 ART)" ([diario.yml](https://github.com/enzonotario/argentinadatos.com/blob/main/.github/workflows/diario.yml)). It is not live. Same maintainer and same terms as DolarApi ([Uso de los datos](https://argentinadatos.com/docs/uso.html): citation required, "una consulta cada 3 horas y por serie"). So it is **not an independent fallback**. Good for a future "last 30 days" chart. Odd fact: its oficial for 2026-11-20 is 1535/1585, while DolarApi shows 1550/1600 dated the same day. I did not find the code that builds this series.

### BCRA API (Banco Central)

**Endpoint (no key):** `curl "https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones/USD?fechadesde=2026-11-16&fechahasta=2026-11-23"` → one `tipoCotizacion` per business day (2026-11-20: 1580.00). No buy/sell split, no retail price, **no blue**. Catalog: [bcra.gob.ar/apis-banco-central](https://www.bcra.gob.ar/apis-banco-central/).

**Terms:** [Aviso legal](https://www.bcra.gob.ar/aviso-legal/): reuse is allowed "con fines informativos, educativos o académicos" with the source cited, but "**No está permitido utilizar los contenidos con fines comerciales, publicitarios o de campaña sin autorización previa y expresa del BCRA.**" It is unclear whether one number on an ad-supported news site counts as "fines comerciales". Ask BCRA before using it. Also: "El BCRA no garantiza el funcionamiento ininterrumpido … incluidos los datos públicos provistos … a través de … (API)".

**Reliability:** high (central bank). Versioned APIs with announced deprecation dates. Wrong data for this widget anyway.

### Ámbito (direct)

`https://mercados.ambito.com/dolar/informal/variacion` → `{"compra":"1655,00","venta":"1675,00","fecha":"20/11/2026 - 18:55",…}` (also `/dolar/oficial/variacion`). It works but is **undocumented**, with no API terms. The [aviso legal](https://www.ambito.com/contenidos/aviso-legal.html) page only covers personal data, and the footer says "Todos los derechos reservados". Use it only through DolarApi's `/v1/ambito/*` or Bluelytics, not directly.

---

## Comparison

| Source               | Data we need                                                | Key                             | Limit vs 48/day                              | Commercial use                               | Attribution                          | Freshness                  | Who runs it                |
| -------------------- | ----------------------------------------------------------- | ------------------------------- | -------------------------------------------- | -------------------------------------------- | ------------------------------------ | -------------------------- | -------------------------- |
| SMN open data        | Current (station) + high/low (computed from model forecast) | No                              | No limit published. OK                       | Yes (CC BY 2.5 AR, "incluso comercialmente") | Yes, SMN                             | Hourly obs, daily forecast | Argentine government       |
| MET Norway           | Current (model) + 6 h max/min                               | No, but identifying UA required | **Max once per 3 h** outside Nordics → 8/day | Yes (CC BY 4.0 / NLOD)                       | Yes, "MET Norway"                    | Every 6 h                  | Norwegian government       |
| Open-Meteo free      | All, one call                                               | No                              | 10k/day. OK                                  | **No** (ads = commercial)                    | CC BY 4.0                            | Hourly-ish                 | Swiss company              |
| OpenWeather free     | Current; high/low needs a 2nd call                          | Yes                             | 1M/month. OK                                 | Yes (ODbL)                                   | Yes                                  | Up to 10 min               | UK company, 95%            |
| WeatherAPI free      | All, one call                                               | Yes                             | 100k/month. OK                               | Yes                                          | Yes (name/logo)                      | Not stated                 | UK company, 95.5%          |
| Visual Crossing free | All, one call                                               | Yes                             | 1,000 records/day. OK                        | Yes (table)                                  | Yes (link)                           | Not checked                | US company                 |
| DolarApi             | Oficial + blue, buy/sell                                    | No                              | No max; suggests 1 per 3 h per series        | Yes (owner: "todo permitido")                | Yes, "DolarApi https://dolarapi.com" | ~1 h                       | One volunteer              |
| Bluelytics           | Oficial + blue, buy/sell/avg                                | No                              | None published                               | "No use terms"                               | Not required                         | Weekdays 10–23 h           | One volunteer              |
| ArgentinaDatos       | Daily close only                                            | No                              | 1 per 3 h per series                         | Yes, cite                                    | Yes                                  | Daily                      | Same volunteer as DolarApi |
| BCRA                 | Official reference only, no blue                            | No                              | Not checked                                  | **Needs BCRA permission**                    | Yes, BCRA                            | Daily                      | Central bank               |

## Open questions and risks

- **SMN parsing.** The files are plain text, Latin-1, with Spanish month names. A format change breaks the parser silently. Validate each field and keep the last good value.
- **SMN forecast hours.** The pron5d rows say "00Hs … 21Hs" with a `FECHA *` footnote mark, but no time zone is written in the file. The daily peak at 15 Hs suggests local time (HOA), like the hourly file's `[HOA]` header. Not confirmed.
- **SMN landing page and license per dataset.** I could not read smn.gob.ar/descarga-de-datos (it blocks bots). The CC BY 2.5 AR license comes from Disposición 25/2022, not from a per-file license. datos.gob.ar leaves the license field empty.
- **Weather condition mapping.** SMN gives free Spanish text ("Cubierto", "Nublado con lluvia"). MET gives symbol codes. Each needs its own icon map. Mixing the two sources means two maps.
- **Upstream rights for the blue dollar.** Both dollar APIs scrape media sites (DolarHoy, Ámbito, La Nación, El Cronista). DolarHoy claims rights over its tables under Ley 11.723. Prices as plain facts are usually not protected, but this is not legal advice. Citing "DolarApi, fuente: DolarHoy" lowers the risk.
- **Timestamps lie on holidays.** Both dollar APIs stamped today's time on Friday's value. Show "último cierre" or the source's date, not "hace X minutos".
- **Single-volunteer services.** DolarApi and Bluelytics can stop at any time. Both have broken before and were fixed by hand. Use them as primary + fallback and cache the last good value.
- **Refresh rate.** Dollar data changes at most hourly, and only on business days. MET Norway allows once per 3 hours. A 30-minute refresh is fine for SMN, DolarApi (no hard limit) and Bluelytics. Use 3 hours for MET Norway.
- **Not verified:** WeatherAPI data update interval. Whether OpenWeather One Call asks for a card. Visual Crossing column alignment. How Bluelytics combines its three blue sources. How often DolarApi's cron actually runs.
