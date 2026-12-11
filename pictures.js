const fallbackArtwork = {
  'Яблоко': '<path fill="#cd4937" d="M32 20C3 6 6 54 26 56Q32 53 38 56C60 54 60 7 32 20Z"/><path fill="#40834a" d="M30 21Q30 4 48 6Q43 18 30 21Z"/>',
  'Базилик': '<path fill="#52884a" d="M30 57Q8 53 9 28Q29 28 31 48Q26 19 45 5Q57 28 35 42Q45 28 59 32Q55 52 33 53Z"/>',
  'Мухомор': '<path fill="#e1c4a0" d="M27 29H37L42 57H22Z"/><path fill="#c54839" d="M3 32Q29 -10 60 32Z"/><g fill="white"><circle cx="25" cy="21" r="3"/><circle cx="39" cy="24" r="3"/></g>',
  'Подсолнух': '<path stroke="#48824e" stroke-width="5" d="M32 32V62"/><g fill="#e7ac25"><ellipse cx="32" cy="25" rx="12" ry="24"/><ellipse cx="32" cy="25" rx="24" ry="12"/><ellipse cx="32" cy="25" rx="12" ry="23" transform="rotate(45 32 25)"/><ellipse cx="32" cy="25" rx="12" ry="23" transform="rotate(-45 32 25)"/></g><circle cx="32" cy="25" r="11" fill="#624229"/>',
  'Кролик': '<g fill="#99948a"><ellipse cx="29" cy="44" rx="22" ry="15"/><circle cx="44" cy="32" r="12"/><ellipse cx="40" cy="16" rx="4" ry="13"/><ellipse cx="49" cy="15" rx="4" ry="13"/></g><circle cx="48" cy="30" r="2"/><circle cx="8" cy="43" r="6" fill="#ccc8c2"/>'
};
function loadDistractionImage(src, alt) {
  const img = new Image();
  img.alt = alt;
  img.onerror = () => {
    img.onerror = null;
    img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + fallbackArtwork[alt] + '</svg>');
  };
  img.src = src;
  return img;
}
const distractionImages = [
  loadDistractionImage('https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Red_Apple.jpg/250px-Red_Apple.jpg', 'Яблоко'),
  loadDistractionImage('https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/Basil-Basilico-Ocimum_basilicum-albahaca.jpg/250px-Basil-Basilico-Ocimum_basilicum-albahaca.jpg', 'Базилик'),
  loadDistractionImage('https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/Fliegenpilz_%28Amanita_muscaria%29_3.jpg/250px-Fliegenpilz_%28Amanita_muscaria%29_3.jpg', 'Мухомор'),
  loadDistractionImage('https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Sunflower_sky_backdrop_cutout.png/250px-Sunflower_sky_backdrop_cutout.png', 'Подсолнух')
];
