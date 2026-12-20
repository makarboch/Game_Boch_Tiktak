const fallbackArtwork = {
  'Яблоко': '../images/apple.svg',
  'Базилик': '../images/basil.svg',
  'Мухомор': '../images/mushroom.svg',
  'Подсолнух': '../images/sunflower.svg',
};
function loadDistractionImage(src, alt) {
  const img = new Image();
  img.alt = alt;
  img.onerror = () => {
    img.onerror = null;
    img.src = fallbackArtwork[alt];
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
