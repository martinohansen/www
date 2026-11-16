// Pins every place link that has coordinates and fits the map around them.
const map = L.map("guide-map", { scrollWheelZoom: false });

// Stadia serves tiles without an API key to domains registered in the
// Stadia account, and to localhost.
L.tileLayer(
  "https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png",
  {
    maxZoom: 20,
    attribution:
      '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> ' +
      '&copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ' +
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
).addTo(map);

const points = [];
for (const heading of document.querySelectorAll(".guide-page h2[data-emoji]")) {
  const icon = L.divIcon({
    className: "guide-pin",
    html: `<span>${heading.dataset.emoji}</span>`,
    iconSize: [30, 30],
    popupAnchor: [0, -12],
  });
  const list = heading.nextElementSibling;
  for (const link of list.querySelectorAll("a[data-lat]")) {
    const point = [Number(link.dataset.lat), Number(link.dataset.lon)];
    L.marker(point, { icon, title: link.textContent })
      .bindPopup(popupFor(link))
      .addTo(map);
    points.push(point);
  }
}

map.fitBounds(points, { padding: [24, 24] });

// A note is the list item text after the link, for example
// "<a>Name</a> — Note".
function popupFor(link) {
  const popup = document.createElement("div");
  const name = document.createElement("a");
  name.href = link.href;
  name.textContent = link.textContent;
  popup.append(name);
  const note = link.parentElement.textContent
    .slice(link.textContent.length)
    .replace(/^\s*—\s*/, "")
    .trim();
  if (note) {
    const text = document.createElement("p");
    text.textContent = note;
    popup.append(text);
  }
  return popup;
}
