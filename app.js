(function(){
"use strict";
const places=[
{id:"nyc",name:"New York",country:"United States",lat:40.7128,lon:-74.0060},
{id:"lon",name:"London",country:"United Kingdom",lat:51.5072,lon:-0.1276},
{id:"rei",name:"Reykjavík",country:"Iceland",lat:64.1466,lon:-21.9426},
{id:"sao",name:"São Paulo",country:"Brazil",lat:-23.5505,lon:-46.6333},
{id:"cap",name:"Cape Town",country:"South Africa",lat:-33.9249,lon:18.4241},
{id:"sin",name:"Singapore",country:"Singapore",lat:1.3521,lon:103.8198},
{id:"tok",name:"Tokyo",country:"Japan",lat:35.6762,lon:139.6503},
{id:"syd",name:"Sydney",country:"Australia",lat:-33.8688,lon:151.2093}
];
const $=id=>document.getElementById(id),canvas=$("globe"),ctx=canvas.getContext("2d"),list=$("place-list"),KEY="worldtrace:import:v1";
const LABEL={cables:"Submarine cable",landing:"Landing station",centers:"Data center",exchanges:"Internet exchange",other:"Other imported feature"};
const COLORS={cables:"#d9a36f",landing:"#8ec8b4",centers:"#93a9d6",exchanges:"#c89ac7",other:"#b8c5c0"};
const METRICS={
population:{label:"Total population",indicator:"SP.POP.TOTL",unit:"people",format:v=>fmtNumber(v)},
density:{label:"Population density",indicator:"EN.POP.DNST",unit:"people per km²",format:v=>fmtNumber(v)+" / km²"},
age014:{label:"Population ages 0–14",indicator:"SP.POP.0014.TO.ZS",unit:"% of population",format:v=>v.toFixed(1)+"%"},
age1564:{label:"Population ages 15–64",indicator:"SP.POP.1564.TO.ZS",unit:"% of population",format:v=>v.toFixed(1)+"%"},
age65:{label:"Population ages 65+",indicator:"SP.POP.65UP.TO.ZS",unit:"% of population",format:v=>v.toFixed(1)+"%"},
gdp:{label:"GDP per capita",indicator:"NY.GDP.PCAP.CD",unit:"current US dollars",format:v=>"$"+fmtNumber(v)},
poverty:{label:"Poverty headcount",indicator:"SI.POV.DDAY",unit:"% of population",format:v=>v.toFixed(1)+"%"},
life:{label:"Life expectancy at birth",indicator:"SP.DYN.LE00.IN",unit:"years",format:v=>v.toFixed(1)+" years"},
healthSpend:{label:"Health expenditure per person",indicator:"SH.XPD.CHEX.PC.CD",unit:"current US dollars",format:v=>"$"+fmtNumber(v)},
internet:{label:"Individuals using the internet",indicator:"IT.NET.USER.ZS",unit:"% of population",format:v=>v.toFixed(1)+"%"}
};
const state={lon:.2,lat:.08,zoom:1,selected:"lon",selectedImported:null,selectedCountry:null,drag:false,lastX:0,lastY:0,moved:false,showCities:true,showCountryDots:true,metricKey:"population",countryMetrics:[],metricsLoaded:false,osmCables:[],showOSMCables:true,layers:{cables:true,landing:true,centers:true,exchanges:true,other:true},dataset:null,landRings:[]};
const rad=n=>n*Math.PI/180;
function safeText(v,n){return typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";}
function safeUrl(v){const s=safeText(v,500);if(!s)return"";try{const u=new URL(s);return u.protocol==="https:"||u.protocol==="http:"?u.href:"";}catch{return"";}}
function validDate(v){const s=safeText(v,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+"T00:00:00Z"))?s:"";}
function category(v,fallback){const k=safeText(v,60).toLowerCase().replace(/[\s_]+/g,"-");const m={cables:"cables",centers:"centers",exchanges:"exchanges",cable:"cables","submarine-cable":"cables","submarine-cables":"cables",landing:"landing","landing-station":"landing","landing-stations":"landing","data-center":"centers","data-centre":"centers",datacenter:"centers","data-centers":"centers","internet-exchange":"exchanges",exchange:"exchanges",ixp:"exchanges",other:"other"};return m[k]||fallback;}
function geometry(type,coords,count){
 const point=c=>{if(!Array.isArray(c)||c.length<2||!Number.isFinite(c[0])||!Number.isFinite(c[1])||c[0]<-180||c[0]>180||c[1]<-90||c[1]>90)throw new Error("Coordinates must be WGS84 longitude and latitude.");if(++count.value>12000)throw new Error("The dataset exceeds 12,000 coordinates.");return[Number(c[0]),Number(c[1])];};
 if(type==="Point")return{type,coordinates:point(coords)};
 if(type==="MultiPoint"){if(!Array.isArray(coords)||!coords.length||coords.length>1000)throw new Error("MultiPoint must contain 1 to 1,000 points.");return{type,coordinates:coords.map(point)};}
 if(type==="LineString"){if(!Array.isArray(coords)||coords.length<2||coords.length>5000)throw new Error("LineString must contain 2 to 5,000 coordinates.");return{type,coordinates:coords.map(point)};}
 if(type==="MultiLineString"){if(!Array.isArray(coords)||!coords.length||coords.length>200)throw new Error("MultiLineString must contain 1 to 200 lines.");return{type,coordinates:coords.map(line=>{if(!Array.isArray(line)||line.length<2)throw new Error("Each line needs at least two coordinates.");return line.map(point);})};}
 throw new Error("Supported geometry types: Point, MultiPoint, LineString, MultiLineString.");
}
function normalizeFeature(f,i,fallback,count){
 if(!f||f.type!=="Feature"||!f.geometry)throw new Error("Each record must be a GeoJSON Feature with geometry.");
 const p=f.properties&&typeof f.properties==="object"&&!Array.isArray(f.properties)?f.properties:{};
 return{id:"import-"+(i+1),name:safeText(p.name||p.title||("Imported feature "+(i+1)),100)||("Imported feature "+(i+1)),category:category(p.category||p.kind||p.layer||p.type,fallback),geometry:geometry(f.geometry.type,f.geometry.coordinates,count)};
}
function validateDataset(raw){
 if(!raw||raw.version!==1||!Array.isArray(raw.features)||raw.features.length<1||raw.features.length>300)return null;
 const source=safeText(raw.source,160),license=safeText(raw.license,160),sourceUrl=raw.sourceUrl?safeUrl(raw.sourceUrl):"",updated=raw.updated?validDate(raw.updated):"";
 if(!source||!license||(raw.sourceUrl&&!sourceUrl)||(raw.updated&&!updated))return null;
 const count={value:0};
 try{const features=raw.features.map((f,i)=>normalizeFeature({type:"Feature",geometry:f.geometry,properties:{name:f.name,category:f.category}},i,"other",count));return{version:1,source,sourceUrl,license,updated,importedAt:safeText(raw.importedAt,40),features};}catch{return null;}
}
function loadDataset(){try{const raw=localStorage.getItem(KEY);if(!raw)return null;const d=validateDataset(JSON.parse(raw));if(!d)throw new Error();return d;}catch{$("import-status").textContent="Saved import could not be read. Clear it or import a valid file.";return null;}}
function project(lat,lon){const p=rad(lat),l=rad(lon)+state.lon,c=Math.cos(p),x=c*Math.sin(l),y=Math.sin(p)*Math.cos(state.lat)-c*Math.cos(l)*Math.sin(state.lat),z=Math.sin(p)*Math.sin(state.lat)+c*Math.cos(l)*Math.cos(state.lat),r=330*state.zoom;return{x:450+r*x,y:450-r*y,z};}
function fmt(v,pos,neg){return Math.abs(v).toFixed(4)+"° "+(v>=0?pos:neg);}
function firstCoord(g){if(!g)return null;if(g.type==="Point")return g.coordinates;if(g.type==="MultiPoint"||g.type==="LineString")return g.coordinates[0]||null;if(g.type==="MultiLineString")return g.coordinates[0]&&g.coordinates[0][0]||null;return null;}
function drawGrid(){ctx.strokeStyle="rgba(139,180,170,.18)";ctx.lineWidth=1;for(let lat=-60;lat<=60;lat+=30){ctx.beginPath();let active=false;for(let lon=-180;lon<=180;lon+=3){const p=project(lat,lon);if(p.z>0){if(!active){ctx.moveTo(p.x,p.y);active=true;}else ctx.lineTo(p.x,p.y);}else active=false;}ctx.stroke();}for(let lon=-180;lon<180;lon+=30){ctx.beginPath();let active=false;for(let lat=-90;lat<=90;lat+=3){const p=project(lat,lon);if(p.z>0){if(!active){ctx.moveTo(p.x,p.y);active=true;}else ctx.lineTo(p.x,p.y);}else active=false;}ctx.stroke();}}
function drawLand(){ctx.save();ctx.strokeStyle="#49645c";ctx.lineWidth=1.2;ctx.globalAlpha=.9;ctx.lineJoin="round";state.landRings.forEach(r=>{ctx.beginPath();let active=false,prev=null;r.forEach(c=>{const p=project(c[1],c[0]);if(prev&&Math.abs(c[0]-prev[0])>180)active=false;if(p.z>.025){if(!active){ctx.moveTo(p.x,p.y);active=true;}else ctx.lineTo(p.x,p.y);}else active=false;prev=c;});ctx.stroke();});ctx.restore();}
function drawPoint(c,f){const p=project(c[1],c[0]);if(p.z<=0)return;const selected=f.id===state.selectedImported;ctx.beginPath();ctx.arc(p.x,p.y,selected?7:4.5,0,Math.PI*2);ctx.fillStyle=COLORS[f.category]||COLORS.other;ctx.fill();ctx.strokeStyle="#0d171b";ctx.lineWidth=1.6;ctx.stroke();if(selected){ctx.beginPath();ctx.arc(p.x,p.y,12,0,Math.PI*2);ctx.strokeStyle=COLORS[f.category]||COLORS.other;ctx.lineWidth=1.3;ctx.stroke();}}
function drawLine(line,f){ctx.save();ctx.beginPath();let active=false,prev=null;line.forEach(c=>{const p=project(c[1],c[0]);if(prev&&Math.abs(c[0]-prev[0])>180)active=false;if(p.z>.025){if(!active){ctx.moveTo(p.x,p.y);active=true;}else ctx.lineTo(p.x,p.y);}else active=false;prev=c;});ctx.strokeStyle=COLORS[f.category]||COLORS.other;ctx.lineWidth=f.id===state.selectedImported?3.2:1.9;ctx.setLineDash([6,4]);ctx.stroke();ctx.setLineDash([]);ctx.restore();}
function drawOSMCables(){if(!state.showOSMCables||!state.osmCables.length)return;state.osmCables.forEach(f=>{ctx.save();ctx.beginPath();let active=false,prev=null;f.geometry.forEach(c=>{const p=project(c[1],c[0]);if(prev&&Math.abs(c[0]-prev[0])>180)active=false;if(p.z>.025){if(!active){ctx.moveTo(p.x,p.y);active=true;}else ctx.lineTo(p.x,p.y);}else active=false;prev=c;});ctx.strokeStyle="#6ebbd3";ctx.lineWidth=2.2;ctx.globalAlpha=.9;ctx.setLineDash([]);ctx.stroke();ctx.restore();});}
function drawImported(){if(!state.dataset)return;state.dataset.features.forEach(f=>{if(!state.layers[f.category])return;const g=f.geometry;if(g.type==="Point")drawPoint(g.coordinates,f);else if(g.type==="MultiPoint")g.coordinates.forEach(c=>drawPoint(c,f));else if(g.type==="LineString")drawLine(g.coordinates,f);else if(g.type==="MultiLineString")g.coordinates.forEach(line=>drawLine(line,f));});}
function draw(){ctx.clearRect(0,0,900,900);const r=330*state.zoom;ctx.save();ctx.shadowColor="rgba(70,145,160,.22)";ctx.shadowBlur=26;ctx.beginPath();ctx.arc(450,450,r,0,Math.PI*2);ctx.fillStyle="#14272c";ctx.fill();ctx.shadowBlur=0;ctx.clip();const ocean=ctx.createRadialGradient(355,320,25,450,450,r*1.15);ocean.addColorStop(0,"#1b3941");ocean.addColorStop(.72,"#10252d");ocean.addColorStop(1,"#09151c");ctx.fillStyle=ocean;ctx.fillRect(450-r,450-r,2*r,2*r);drawGrid();drawLand();ctx.restore();ctx.beginPath();ctx.arc(450,450,r,0,Math.PI*2);ctx.strokeStyle="#668b88";ctx.lineWidth=2;ctx.stroke();drawImported();drawOSMCables();drawCountryDots();if(state.showCities)places.forEach(p=>{const q=project(p.lat,p.lon);if(q.z<=0)return;const selected=p.id===state.selected;ctx.beginPath();ctx.arc(q.x,q.y,selected?8:5,0,Math.PI*2);ctx.fillStyle=selected?"#e4b67a":"#8ec8b4";ctx.fill();ctx.strokeStyle="#0d171b";ctx.lineWidth=2;ctx.stroke();if(selected){ctx.beginPath();ctx.arc(q.x,q.y,14,0,Math.PI*2);ctx.strokeStyle="#e4b67a";ctx.lineWidth=1;ctx.stroke();}});ctx.fillStyle="#9ba9a5";ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillText("N",450,70);ctx.fillText("S",450,840);}
function status(){const n=state.dataset?state.dataset.features.length:0;$("view-status").textContent=(state.showCities?places.length+" city references":"City references hidden")+" · "+(state.landRings.length?"Natural Earth land":"land outline unavailable")+" · "+n+" imported"+(state.osmCables.length?" · "+state.osmCables.length+" OSM cable lines":"")+(state.countryMetrics.length?" · "+state.countryMetrics.length+" country records":"");}
function summary(){const fs=state.dataset?state.dataset.features:[];Object.keys(LABEL).forEach(k=>{const el=$("count-"+k);if(el)el.textContent=String(fs.filter(f=>f.category===k).length);});$("count-cities").textContent=state.showCities?String(places.length):"off";$("import-summary").textContent=state.dataset?fs.length+" features · "+state.dataset.source+" · "+state.dataset.license+" · user supplied, not independently verified":"No user dataset imported.";$("import-provenance").textContent=state.dataset?state.dataset.source+" · "+state.dataset.license+(state.dataset.updated?" · updated "+state.dataset.updated:""):"No user dataset imported";$("export-data").disabled=!state.dataset;$("clear-data").disabled=!state.dataset;status();}
function coordLabel(f){const c=firstCoord(f.geometry);return c?fmt(c[1],"N","S")+", "+fmt(c[0],"E","W"):f.geometry.type;}
function renderList(){const q=$("search").value.trim().toLowerCase();list.replaceChildren();const cities=places.filter(p=>(p.name+" "+p.country).toLowerCase().includes(q));cities.forEach(p=>{const b=document.createElement("button");b.type="button";b.className="place";b.setAttribute("aria-pressed",String(p.id===state.selected));const left=document.createElement("span"),name=document.createElement("strong"),country=document.createElement("span"),coord=document.createElement("span");name.textContent=p.name;country.textContent=p.country;left.append(name,country);coord.className="coord";coord.textContent=p.lat.toFixed(1)+"°, "+p.lon.toFixed(1)+"°";b.append(left,coord);b.addEventListener("click",()=>selectCity(p.id,true));list.append(b);});const imported=state.dataset?state.dataset.features.filter(f=>(f.name+" "+LABEL[f.category]+" "+state.dataset.source).toLowerCase().includes(q)):[];imported.forEach(f=>{const b=document.createElement("button");b.type="button";b.className="place imported-place";b.setAttribute("aria-pressed",String(f.id===state.selectedImported));const left=document.createElement("span"),name=document.createElement("strong"),kind=document.createElement("span"),coord=document.createElement("span");name.textContent=f.name;kind.textContent=LABEL[f.category]+" · imported";left.append(name,kind);coord.className="coord";coord.textContent=coordLabel(f);b.append(left,coord);b.addEventListener("click",()=>selectImported(f.id,true));list.append(b);});const countryMatches=$("search").value.trim().length>=2?state.countryMetrics.filter(c=>(c.name+" "+c.iso2+" "+c.iso3+" "+c.capital).toLowerCase().includes(q)).slice(0,12):[];countryMatches.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="place country-place";b.setAttribute("aria-pressed",String(c.iso3===state.selectedCountry));const left=document.createElement("span"),name=document.createElement("strong"),meta=document.createElement("span"),coord=document.createElement("span");name.textContent=c.name;meta.textContent=(c.capital?c.capital+" · ":"")+c.iso3+" · country data";left.append(name,meta);coord.className="coord";coord.textContent=c.region||"";b.append(left,coord);b.addEventListener("click",()=>selectCountry(c.iso3,true));list.append(b);});if(!cities.length&&!imported.length&&!countryMatches.length){const p=document.createElement("p");p.className="panel-meta";p.textContent="No matching locations or imported records. Load country data and search by country name.";list.append(p);}}
function selectCity(id,rotate){const p=places.find(x=>x.id===id);if(!p)return;state.showCities=true;$("cities").checked=true;state.selected=id;state.selectedImported=null;state.selectedCountry=null;if(rotate){state.lon=-rad(p.lon);state.lat=rad(p.lat);} $("detail-title").textContent=p.name;$("detail-type").textContent="City reference point · "+p.country;$("detail-copy").textContent="Approximate city-center coordinates for geographic orientation. This is not a facility or cable landing location.";$("detail-lat").textContent=fmt(p.lat,"N","S");$("detail-lon").textContent=fmt(p.lon,"E","W");$("detail-status").textContent="Reference only";$("detail-confidence").textContent="City-level";renderList();summary();draw();}
function selectImported(id,rotate){const f=state.dataset&&state.dataset.features.find(x=>x.id===id);if(!f)return;state.layers[f.category]=true;$(f.category).checked=true;state.selected=null;state.selectedImported=id;state.selectedCountry=null;const c=firstCoord(f.geometry);if(rotate&&c){state.lon=-rad(c[0]);state.lat=rad(c[1]);}$("detail-title").textContent=f.name;$("detail-type").textContent=LABEL[f.category]+" · User imported";$("detail-copy").textContent=f.geometry.type+" geometry. Source: "+state.dataset.source+". License: "+state.dataset.license+". This record is user-supplied and has not been independently verified.";$("detail-lat").textContent=c?fmt(c[1],"N","S"):"Not available";$("detail-lon").textContent=c?fmt(c[0],"E","W"):"Not available";$("detail-status").textContent="User supplied";$("detail-confidence").textContent="Unverified";renderList();summary();draw();}

function fmtNumber(v){return new Intl.NumberFormat("en-US",{maximumFractionDigits:0,notation:v>=1000000000?"compact":"standard"}).format(v);}
function currentMetric(){return METRICS[state.metricKey]||METRICS.population;}
function metricValues(){return state.countryMetrics.map(c=>c.values[state.metricKey]).filter(v=>Number.isFinite(v)&&v>0).sort((a,b)=>a-b);}
function metricColor(value,sorted){if(!sorted.length)return"#8ec8b4";let lo=0,hi=sorted.length;while(lo<hi){const mid=(lo+hi)>>1;if(sorted[mid]<=value)lo=mid+1;else hi=mid;}const t=lo/Math.max(1,sorted.length);return t<.25?"#326b9a":t<.5?"#59a9a4":t<.75?"#d5b36b":"#bd684f";}
function drawCountryDots(){
 if(!state.showCountryDots||!state.countryMetrics.length)return;
 const values=metricValues();
 state.countryMetrics.forEach(c=>{
  const value=c.values[state.metricKey];if(!Number.isFinite(value)||value<0||!Number.isFinite(c.lat)||!Number.isFinite(c.lon))return;
  const p=project(c.lat,c.lon);if(p.z<=.02)return;
  const pop=c.values.population||0;
  const radius=state.metricKey==="population"?Math.max(3,Math.min(10,2+Math.log10(Math.max(1,pop))*.55)):Math.max(2.8,Math.min(7,3.2+Math.log10(Math.max(1,pop))*.22));
  ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fillStyle=metricColor(value,values);ctx.globalAlpha=.9;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle="#09151c";ctx.lineWidth=1.5;ctx.stroke();
  if(c.iso3===state.selectedCountry){ctx.beginPath();ctx.arc(p.x,p.y,radius+5,0,Math.PI*2);ctx.strokeStyle="#f1d08b";ctx.lineWidth=1.6;ctx.stroke();}
 });
}
function setMetricStatus(message,kind){const el=$("metric-status");if(!el)return;el.textContent=message;el.dataset.state=kind||"";}
function selectMetric(key){
 if(METRICS[key]){state.metricKey=key;const m=currentMetric();setMetricStatus(state.metricsLoaded?m.label+" · latest available country values. Observation years vary.":"Load the World Bank data to display this indicator.");}
 else if(key==="religion"){setMetricStatus("Pew Research Center publishes estimates for 201 countries (2010 and 2020). The downloadable workbook requires a Pew account and its terms must be reviewed before importing. No religious composition is being guessed or generated.","");}
 else if(key==="ethnicity"||key==="race"){setMetricStatus("There is no single globally comparable race or ethnicity dataset. Definitions and collection practices differ by country. WorldTrace will only map country-reported data with its own source, year, definition, and coverage.","");}
 if(state.selectedCountry&&METRICS[key])selectCountry(state.selectedCountry,false);
 else{renderList();draw();}
}
async function loadCountryMetrics(){
 const button=$("load-metrics");if(button)button.disabled=true;
 setMetricStatus("Loading country reference points and latest available indicators from the World Bank…");
 const api="https://api.worldbank.org/v2";
 try{
  const countryResponse=await fetch(api+"/country?format=json&per_page=400",{mode:"cors",credentials:"omit",headers:{Accept:"application/json"}});
  if(!countryResponse.ok)throw new Error("Country directory request failed ("+countryResponse.status+").");
  const countryPayload=await countryResponse.json(),countryRows=Array.isArray(countryPayload[1])?countryPayload[1]:[];
  const countries=countryRows.filter(c=>c.region&&c.region.id!=="NA"&&c.iso2Code&&c.id&&Number.isFinite(Number(c.latitude))&&Number.isFinite(Number(c.longitude))&&(Number(c.latitude)!==0||Number(c.longitude)!==0)).map(c=>({iso2:c.iso2Code,iso3:c.id,name:c.name,capital:c.capitalCity||"",region:c.region.value,income:c.incomeLevel&&c.incomeLevel.value,lat:Number(c.latitude),lon:Number(c.longitude),values:{}}));
  if(!countries.length)throw new Error("The World Bank returned no usable country reference points.");
  const codes=Object.entries(METRICS);
  const results=await Promise.allSettled(codes.map(async([key,meta])=>{
   const url=api+"/country/all/indicator/"+encodeURIComponent(meta.indicator)+"?format=json&per_page=500&mrnev=1";
   const response=await fetch(url,{mode:"cors",credentials:"omit",headers:{Accept:"application/json"}});
   if(!response.ok)throw new Error(meta.indicator+" request failed ("+response.status+").");
   const payload=await response.json(),rows=Array.isArray(payload[1])?payload[1]:[];
   const map=new Map();
   rows.forEach(row=>{const code=row.countryiso3code||row.country&&row.country.id;if(code&&Number.isFinite(Number(row.value)))map.set(code,{value:Number(row.value),year:String(row.date||"")});});
   return{key,map};
  }));
  const byCode=new Map(countries.map(c=>[c.iso3,c]));
  let loaded=0,failed=[];
  results.forEach((result,i)=>{
   if(result.status!=="fulfilled"){failed.push(codes[i][1].label);return;}
   loaded++;const {key,map}=result.value;
   map.forEach((entry,code)=>{const c=byCode.get(code);if(c){c.values[key]=entry.value;c.values[key+"_year"]=entry.year;}});
  });
  state.countryMetrics=countries.filter(c=>Object.keys(c.values).some(k=>!k.endsWith("_year")));
  state.metricsLoaded=loaded>0;
  if(!state.metricsLoaded)throw new Error("The indicator service did not return usable data.");
  const populationCount=state.countryMetrics.filter(c=>Number.isFinite(c.values.population)).length;
  setMetricStatus(loaded+" of "+codes.length+" indicators loaded for "+state.countryMetrics.length+" countries. Population available for "+populationCount+". "+(failed.length?"Unavailable: "+failed.join(", ")+". ":"")+"Latest available observations; years vary by indicator and country.","success");
  renderList();summary();draw();
 }catch(error){setMetricStatus((error&&error.message)||"World Bank data could not be loaded. Check your connection and try again.","error");}
 finally{if(button)button.disabled=false;}
}
function selectCountry(iso3,rotate){
 const c=state.countryMetrics.find(x=>x.iso3===iso3);if(!c)return;
 state.selectedCountry=iso3;state.selected=null;state.selectedImported=null;
 if(rotate){state.lon=-rad(c.lon);state.lat=rad(c.lat);}
 const m=currentMetric(),value=c.values[state.metricKey],year=c.values[state.metricKey+"_year"];
 $("detail-title").textContent=c.name;
 $("detail-type").textContent="Country profile · "+(c.region||"World Bank country record");
 $("detail-copy").textContent=(c.capital?"Capital reference: "+c.capital+". ":"")+"World Bank country-level data. This dot is a country reference point, not a population location or facility.";
 $("detail-lat").textContent=fmt(c.lat,"N","S");$("detail-lon").textContent=fmt(c.lon,"E","W");
 $("detail-status").textContent=Number.isFinite(value)?(year?"Reported "+year:"Latest reported"):"No observation";
 $("detail-confidence").textContent=Number.isFinite(value)?m.label:"Data unavailable";
 const extra=[];
 Object.entries(METRICS).forEach(([key,meta])=>{if(Number.isFinite(c.values[key]))extra.push(meta.label+": "+meta.format(c.values[key])+(c.values[key+"_year"]?" ("+c.values[key+"_year"]+")":""));});
 $("detail-copy").textContent+=" "+(extra.slice(0,5).join(" · ")||"No additional indicators are available for this country.");
 renderList();draw();
}
function nearestCountry(pt){
 let found=null,best=13;
 state.countryMetrics.forEach(c=>{if(!Number.isFinite(c.values[state.metricKey]))return;const p=project(c.lat,c.lon);if(p.z<=.02)return;const d=Math.hypot(p.x-pt.x,p.y-pt.y);if(d<best){best=d;found=c;}});
 return found?{country:found,distance:best}:null;
}


async function loadOSMCables(){
 const button=$("load-osm-cables"),statusEl=$("osm-status");
 if(button)button.disabled=true;
 if(statusEl)statusEl.textContent="Querying OpenStreetMap for publicly mapped submarine communication lines…";
 const query='[out:json][timeout:60];(way["communication"="line"]["submarine"="yes"];way["communication"="line"]["location"="underwater"];way["seamark:type"="cable_submarine"];);out tags geom;';
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),65000);
 try{
  const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",mode:"cors",credentials:"omit",headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8","Accept":"application/json"},body:"data="+encodeURIComponent(query),signal:controller.signal});
  if(!response.ok)throw new Error("OpenStreetMap query failed ("+response.status+"). Try again later.");
  const payload=await response.json();
  if(!payload||!Array.isArray(payload.elements))throw new Error("The OpenStreetMap response did not contain a valid element list.");
  const lines=payload.elements.filter(e=>e.type==="way"&&Array.isArray(e.geometry)&&e.geometry.length>=2).slice(0,2500).map(e=>({id:"osm-"+e.id,name:(e.tags&&(e.tags.name||e.tags.ref))||("OpenStreetMap way "+e.id),operator:e.tags&&e.tags.operator||"",geometry:e.geometry.filter(p=>Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&p.lon>=-180&&p.lon<=180&&p.lat>=-90&&p.lat<=90).map(p=>[p.lon,p.lat])})).filter(f=>f.geometry.length>=2);
  state.osmCables=lines;window.dispatchEvent(new CustomEvent("worldtrace:osm-cables-loaded",{detail:{lines}}));
  $("count-osm-cables").textContent=String(lines.length);
  if(statusEl)statusEl.textContent=lines.length+" mapped line features loaded. OpenStreetMap coverage is incomplete; these are community-mapped features, not a complete or authoritative cable inventory.";
  draw();status();
 }catch(error){
  if(statusEl)statusEl.textContent=(error&&error.name==="AbortError")?"The OpenStreetMap query timed out. Try again later.":(error&&error.message)||"OpenStreetMap data could not be loaded.";
 }finally{clearTimeout(timeout);if(button)button.disabled=false;}
}

function pointFromEvent(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*900/r.width,y:(e.clientY-r.top)*900/r.height};}
function distanceToSegment(point,a,b){const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy,t=length?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/length)):0;return Math.hypot(point.x-(a.x+t*dx),point.y-(a.y+t*dy));}
function nearestImported(pt){let found=null,best=22,lineBest=22,foundLine=false;if(!state.dataset)return null;state.dataset.features.forEach(f=>{if(!state.layers[f.category])return;const g=f.geometry,lines=g.type==="LineString"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates:[];lines.forEach(line=>{for(let i=1;i<line.length;i++){const previous=line[i-1],next=line[i];if(Math.abs(next[0]-previous[0])>180)continue;const a=project(previous[1],previous[0]),b=project(next[1],next[0]);if(a.z<=.025||b.z<=.025)continue;const d=distanceToSegment(pt,a,b);if(d<best){best=d;lineBest=d;found=f;foundLine=true;}}});});state.dataset.features.forEach(f=>{if(!state.layers[f.category])return;const g=f.geometry,points=g.type==="Point"?[g.coordinates]:g.type==="MultiPoint"?g.coordinates:[];points.forEach(c=>{const p=project(c[1],c[0]);if(p.z<=0)return;const d=Math.hypot(p.x-pt.x,p.y-pt.y);if(d<best&&(!foundLine||d<lineBest-3)){best=d;found=f;}});});return found?{feature:found,distance:best}:null;}
function loadLand(){fetch("/data/land-110m.json",{credentials:"same-origin",cache:"force-cache"}).then(r=>{if(!r.ok)throw new Error();return r.json();}).then(d=>{if(!d||d.source!=="Natural Earth 1:110m land polygons"||!Array.isArray(d.rings)||d.rings.length>400)throw new Error();state.landRings=d.rings.map(r=>{if(!Array.isArray(r)||r.length<3||r.length>300)throw new Error();return r.map(c=>{if(!Array.isArray(c)||c.length<2||!Number.isFinite(c[0])||!Number.isFinite(c[1])||c[0]<-180||c[0]>180||c[1]<-90||c[1]>90)throw new Error();return[c[0],c[1]];});});$("land-status").textContent="Natural Earth 1:110m · public domain";draw();status();}).catch(()=>{$("land-status").textContent="Land outline unavailable";status();});}
async function copyText(s){if(!navigator.clipboard||!navigator.clipboard.writeText)throw new Error("Clipboard access is unavailable in this browser.");await navigator.clipboard.writeText(s);}
async function copyCoordinates(){let c=null;if(state.selectedImported&&state.dataset){const f=state.dataset.features.find(x=>x.id===state.selectedImported);if(f)c=firstCoord(f.geometry);}else{const p=places.find(x=>x.id===state.selected);if(p)c=[p.lon,p.lat];}if(!c){$("copy-status").textContent="Select a location first.";return;}try{await copyText(c[1].toFixed(6)+", "+c[0].toFixed(6));$("copy-status").textContent="Coordinates copied.";}catch(e){$("copy-status").textContent=e.message;}}
async function shareView(){const p=new URLSearchParams({lon:state.lon.toFixed(4),lat:state.lat.toFixed(4),zoom:state.zoom.toFixed(2)}),u=new URL(location.href);u.hash=p.toString();history.replaceState(null,"",u.toString());try{await copyText(u.toString());$("copy-status").textContent="View link copied. It includes rotation and zoom.";}catch(e){$("copy-status").textContent="View link updated in the address bar. "+e.message;}}
function readView(){const p=new URLSearchParams(location.hash.slice(1)),lon=Number(p.get("lon")),lat=Number(p.get("lat")),zoom=Number(p.get("zoom"));if(p.has("lon")&&Number.isFinite(lon)&&Math.abs(lon)<=Math.PI)state.lon=lon;if(p.has("lat")&&Number.isFinite(lat)&&Math.abs(lat)<=1.35)state.lat=lat;if(p.has("zoom")&&Number.isFinite(zoom)&&zoom>=.72&&zoom<=1.35)state.zoom=zoom;}
function importCollection(raw,meta,fallback){if(!raw||raw.type!=="FeatureCollection"||!Array.isArray(raw.features)||raw.features.length<1||raw.features.length>300)throw new Error("Choose a GeoJSON FeatureCollection with 1 to 300 features.");const count={value:0},features=raw.features.map((f,i)=>normalizeFeature(f,i,fallback,count));return validateDataset({version:1,source:meta.source,sourceUrl:meta.sourceUrl,license:meta.license,updated:meta.updated,importedAt:new Date().toISOString(),features});}
async function handleImport(file){const out=$("import-status");try{if(!file)throw new Error("Choose a GeoJSON file first.");if(file.size>2*1024*1024)throw new Error("The file is larger than the 2 MB import limit.");const source=safeText($("import-source").value,160),license=safeText($("import-license").value,160);if(!source||!license)throw new Error("Enter the dataset source and license before importing.");const urlInput=$("import-url").value.trim(),sourceUrl=urlInput?safeUrl(urlInput):"";if(urlInput&&!sourceUrl)throw new Error("Source URL must use http or https.");const dateInput=$("import-updated").value,updated=dateInput?validDate(dateInput):"";if(dateInput&&!updated)throw new Error("Enter a valid dataset update date.");const fallback=$("import-category").value;if(!Object.prototype.hasOwnProperty.call(LABEL,fallback))throw new Error("Choose a valid default category.");const raw=JSON.parse(await file.text()),d=importCollection(raw,{source,sourceUrl,license,updated},fallback);if(!d)throw new Error("The imported dataset failed validation.");const encoded=JSON.stringify(d);if(encoded.length>2300000)throw new Error("The normalized dataset is too large for local browser storage.");localStorage.setItem(KEY,encoded);state.dataset=d;state.selectedImported=null;for(const f of d.features){state.layers[f.category]=true;const toggle=$(f.category);if(toggle)toggle.checked=true;}out.textContent="Imported "+d.features.length+" features locally. Nothing was uploaded. Records are not independently verified.";renderList();summary();draw();}catch(e){out.textContent=e&&e.message?e.message:"The file could not be imported.";}}
function exportDataset(){if(!state.dataset)return;const d=state.dataset,out={type:"FeatureCollection",name:"WorldTrace user-imported dataset",metadata:{source:d.source,sourceUrl:d.sourceUrl,license:d.license,updated:d.updated,importedAt:d.importedAt},features:d.features.map(f=>({type:"Feature",properties:{name:f.name,category:f.category},geometry:f.geometry}))},blob=new Blob([JSON.stringify(out,null,2)],{type:"application/geo+json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="worldtrace-import.geojson";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$("import-status").textContent="Exported the local dataset as GeoJSON.";}
function clearDataset(){if(!state.dataset)return;if(!window.confirm("Clear the locally stored imported dataset?"))return;try{localStorage.removeItem(KEY);}catch{$("import-status").textContent="Could not clear saved data. Check this browser’s storage settings and try again.";return;}state.dataset=null;state.selectedImported=null;$("import-status").textContent="Local imported data cleared.";renderList();summary();selectCity("lon",false);}
function resetView(){state.lon=.2;state.lat=.08;state.zoom=1;history.replaceState(null,"",location.pathname+location.search);draw();}
canvas.addEventListener("pointerdown",e=>{state.drag=true;state.moved=false;state.lastX=e.clientX;state.lastY=e.clientY;canvas.classList.add("dragging");canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{if(!state.drag)return;const dx=e.clientX-state.lastX,dy=e.clientY-state.lastY;if(Math.abs(dx)+Math.abs(dy)>1)state.moved=true;state.lon+=dx*.006/state.zoom;state.lat=Math.max(-1.35,Math.min(1.35,state.lat+dy*.006/state.zoom));state.lastX=e.clientX;state.lastY=e.clientY;draw();});
canvas.addEventListener("pointerup",e=>{state.drag=false;canvas.classList.remove("dragging");if(!state.moved){const pt=pointFromEvent(e);let nearest=null,best=22;if(state.showCities)places.forEach(p=>{const q=project(p.lat,p.lon);if(q.z<=0)return;const d=Math.hypot(q.x-pt.x,q.y-pt.y);if(d<best){best=d;nearest={kind:"city",id:p.id};}});const imp=nearestImported(pt);if(imp&&imp.distance<best)nearest={kind:"imported",id:imp.feature.id};const country=nearestCountry(pt);if(country&&country.distance<best)nearest={kind:"country",id:country.country.iso3};if(nearest){if(nearest.kind==="city")selectCity(nearest.id,false);else if(nearest.kind==="country")selectCountry(nearest.id,false);else selectImported(nearest.id,false);}}});
canvas.addEventListener("pointercancel",()=>{state.drag=false;canvas.classList.remove("dragging");});
canvas.addEventListener("wheel",e=>{e.preventDefault();state.zoom=Math.max(.72,Math.min(1.35,state.zoom+(e.deltaY<0?.05:-.05)));draw();},{passive:false});
canvas.addEventListener("keydown",e=>{let ok=true;switch(e.key){case"ArrowLeft":state.lon-=.08;break;case"ArrowRight":state.lon+=.08;break;case"ArrowUp":state.lat=Math.min(1.35,state.lat+.08);break;case"ArrowDown":state.lat=Math.max(-1.35,state.lat-.08);break;case"+":case"=":state.zoom=Math.min(1.35,state.zoom+.08);break;case"-":state.zoom=Math.max(.72,state.zoom-.08);break;case"Home":resetView();break;default:ok=false;}if(ok){e.preventDefault();draw();}});
$("zoom-in").addEventListener("click",()=>{state.zoom=Math.min(1.35,state.zoom+.1);draw();});$("zoom-out").addEventListener("click",()=>{state.zoom=Math.max(.72,state.zoom-.1);draw();});$("reset-view").addEventListener("click",resetView);$("copy-view").addEventListener("click",shareView);$("copy-coordinates").addEventListener("click",copyCoordinates);$("search").addEventListener("input",renderList);
$("cities").addEventListener("change",e=>{state.showCities=e.target.checked;renderList();draw();summary();});
$("country-dots").addEventListener("change",e=>{state.showCountryDots=e.target.checked;draw();});
$("metric-select").addEventListener("change",e=>selectMetric(e.target.value));
$("load-metrics").addEventListener("click",loadCountryMetrics);
$("osm-cables").addEventListener("change",e=>{state.showOSMCables=e.target.checked;draw();});
$("load-osm-cables").addEventListener("click",loadOSMCables);
Object.keys(LABEL).forEach(k=>$(k).addEventListener("change",e=>{state.layers[k]=e.target.checked;draw();}));
$("import-button").addEventListener("click",()=>$("import-file").click());$("import-file").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];handleImport(f);e.target.value="";});$("export-data").addEventListener("click",exportDataset);$("clear-data").addEventListener("click",clearDataset);
state.dataset=loadDataset();readView();renderList();selectCity("lon",false);summary();draw();loadLand();selectMetric(state.metricKey);
})();
