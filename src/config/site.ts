export const SITE = {
  name: 'Hielo Andino',
  url: 'https://fabricadehielos.cl',
  phone: '+56936875529',
  phoneDisplay: '+56 9 3687 5529',
  // Única dirección pública
  address: {
    street: 'Garibaldi 1553',
    commune: 'Ñuñoa',
    full: 'Garibaldi 1553, Ñuñoa, Santiago',
    hours: 'Lunes a sábado, 08:00 a 17:00 h',
  },
};

export const MAPS_DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Garibaldi 1553, Ñuñoa, Chile')}`;
export const MAPS_EMBED = `https://maps.google.com/maps?q=${encodeURIComponent('Garibaldi 1553, Ñuñoa, Chile')}&hl=es&z=16&output=embed`;
export const WAZE = 'https://www.waze.com/ul?ll=-33.4485423%2C-70.6155279&navigate=yes&zoom=17';

export const wa = (msg = 'Hola, quiero cotizar hielo.') =>
  `https://wa.me/${SITE.phone.replace('+', '')}?text=${encodeURIComponent(msg)}`;

export type Faq = { q: string; a: string };

// pedir: cómo se nombra cada hielo en el mensaje de WhatsApp
export const PRODUCTS = [
  { foto: 'cubos', name: 'Cubo Gourmet', pedir: 'Cubo Gourmet', short: 'Nuestro producto principal: cubo cristalino de agua purificada.' },
  { foto: 'tubo', name: 'Tubo', pedir: 'hielo en tubo', short: 'Hielo en formato tubo de agua purificada.' },
  { foto: 'frappe', name: 'Microcubo (frappé)', pedir: 'hielo frappé (microcubo)', short: 'Hielo frappé para barras y coctelería.' },
] as const;

export const RUBROS = ['Restaurant o bar', 'Minimarket o botillería', 'Hotel o cabañas', 'Evento', 'Otro'];

// Sugerencias del cotizador
export const COMUNAS = ['Santiago', 'Ñuñoa', 'Valparaíso', 'Viña del Mar', 'Algarrobo', 'El Quisco'];

// El inicio cambia su título según el anuncio de Google Ads: /hielo-para-hoteles redirige a /?para=hoteles (vercel.json)
export const ANUNCIOS = {
  negocios: {
    h1: 'Fábrica de hielo para negocios en Santiago',
    lead: 'Hielo por mayor directo de fábrica: Cubo Gourmet, tubo y frappé de agua purificada, con despacho programado a tu local.',
    wa: wa('Hola, quiero cotizar hielo por mayor para mi negocio en Santiago.'),
    cierre: 'Cotiza hielo por mayor para tu negocio',
    rubro: '',
  },
  restaurantes: {
    h1: 'Hielo para restaurantes y bares en Santiago',
    lead: 'Cubo Gourmet cristalino para tragos y frappé para la barra. Coordinamos el despacho a tu local para que no te falte hielo en pleno servicio.',
    wa: wa('Hola, quiero cotizar hielo para mi restaurant o bar en Santiago.'),
    cierre: 'Cotiza hielo para tu restaurant o bar',
    rubro: 'Restaurant o bar',
  },
  hoteles: {
    h1: 'Hielo para hoteles en Santiago',
    lead: 'Hielo de agua purificada para el bar, el restaurant y los banquetes de tu hotel, con despachos programados según tu ocupación y tus eventos.',
    wa: wa('Hola, quiero cotizar hielo para mi hotel en Santiago.'),
    cierre: 'Cotiza hielo para tu hotel',
    rubro: 'Hotel o cabañas',
  },
  minimarkets: {
    h1: 'Hielo para minimarkets y botillerías en Santiago',
    lead: 'Repón hielo directo de fábrica para vender en tu local. Dinos cuánto necesitas y cada cuánto, y coordinamos el despacho.',
    wa: wa('Hola, quiero cotizar hielo para vender en mi minimarket o botillería en Santiago.'),
    cierre: 'Cotiza hielo para vender en tu local',
    rubro: 'Minimarket o botillería',
  },
  eventos: {
    h1: 'Hielo para eventos y matrimonios en Santiago',
    lead: 'Cuéntanos fecha, lugar y cantidad, y coordinamos el despacho para tu evento, matrimonio o banquete.',
    wa: wa('Hola, quiero cotizar hielo para un evento en Santiago.'),
    cierre: 'Asegura el hielo de tu evento',
    rubro: 'Evento',
  },
};
