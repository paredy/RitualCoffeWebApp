import type { MenuImportSource } from './menu-import.js';

// Transcribed and visually checked against the supplied PDF on 2026-12-15.
// Prices remain decimal strings. Missing recipe, image and allergen data are not invented.
export const ritualPdfMenu: MenuImportSource = {
  source: 'Menú – RITUAL Coffee Lab.pdf (revisado 2026-12-15)',
  categories: [
    { slug: 'espresso', name: 'Espresso y calientes' },
    { slug: 'filtrados', name: 'Brewing y filtrados' },
    { slug: 'frias', name: 'Bebidas frías y otras bebidas' },
    { slug: 'cocteles', name: 'Cócteles con café' },
  ],
  products: [
    {
      categorySlug: 'espresso',
      name: 'Espresso Simple',
      slug: 'espresso-simple',
      price: '1.50',
      description:
        'Es una extracción donde utilizamos de 10 a 12 gramos de café para obtener un volumen de 30 ml.',
    },
    {
      categorySlug: 'espresso',
      name: 'Espresso Doble',
      slug: 'espresso-doble',
      price: '2.25',
      description:
        'Es una extracción donde utilizamos de 19 hasta 22 gramos de café para obtener un volumen de 60 ml.',
    },
    {
      categorySlug: 'espresso',
      name: 'Americano',
      slug: 'americano-6-oz',
      aliasSlugs: ['americano'],
      aliasNames: ['Americano (6 oz)'],
      price: '1.75',
      description:
        'Es una extracción de un espresso simple más agua caliente en taza de 6 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Americano Grande',
      slug: 'americano-grande-9-oz',
      aliasSlugs: ['americano-grande'],
      aliasNames: ['Americano Grande (9 oz)'],
      price: '2.50',
      description:
        'Es una extracción de un espresso doble más agua caliente en taza de 9 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Capuccino',
      slug: 'capuccino-6-oz',
      aliasSlugs: ['capuccino', 'cappuccino'],
      aliasNames: ['Capuccino (6 oz)', 'Cappuccino'],
      price: '2.00',
      description:
        'Es una extracción de un espresso simple más leche texturizada en taza de 6 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Capuccino Grande',
      slug: 'capuccino-grande-9-oz',
      aliasSlugs: ['capuccino-grande', 'cappuccino-grande'],
      aliasNames: ['Capuccino Grande (9 oz)', 'Cappuccino Grande'],
      price: '2.75',
      description:
        'Es una extracción de un espresso doble más leche texturizada en taza de 9 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Mocaccino Chocolate Blanco o Chocolate Negro',
      slug: 'mocaccino',
      aliasNames: ['Mocaccino (Chocolate Blanco o Negro)'],
      price: '2.50',
      description:
        'Es una extracción de un espresso simple más 1 onz de chocolate líquido Monin más leche texturizada en taza de 9 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Latte',
      slug: 'latte-9-oz',
      aliasSlugs: ['latte'],
      aliasNames: ['Latte (9 oz)'],
      price: '2.00',
      description:
        'Es una extracción de un espresso simple más leche texturizada en taza de 9 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Machiatto',
      slug: 'macchiato-2-oz',
      aliasSlugs: ['machiatto', 'macchiato'],
      aliasNames: ['Macchiato (2 oz)', 'Macchiato'],
      price: '1.75',
      description:
        'Es una extracción de un espresso simple más leche texturizada en taza de 2 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Cortado',
      slug: 'cortado-3-oz',
      aliasSlugs: ['cortado'],
      aliasNames: ['Cortado (3 oz)'],
      price: '1.80',
      description:
        'Es una extracción de un espresso simple más leche texturizada en taza de 3 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Café Bombon',
      slug: 'cafe-bombon-2-oz',
      aliasSlugs: ['cafe-bombon'],
      aliasNames: ['Café Bombón (2 oz)'],
      price: '2.00',
      description:
        'Es una extracción de un espresso simple más leche condensada en taza de 2 onzas.',
    },
    {
      categorySlug: 'espresso',
      name: 'Chocolate',
      slug: 'chocolate',
      aliasSlugs: ['chocolate-caliente-artesanal'],
      aliasNames: ['Chocolate Caliente Artesanal'],
      price: '2.50',
      description: '',
    },
    {
      categorySlug: 'espresso',
      name: 'Chai Latte',
      slug: 'chai-latte',
      price: '2.50',
      description: '',
    },
    {
      categorySlug: 'espresso',
      name: 'Infusiones con Frutas Deshidratadas',
      slug: 'infusiones-con-frutas-deshidratadas',
      price: '2.00',
      description: '',
    },

    {
      categorySlug: 'filtrados',
      name: 'Aeropress (250 ml)',
      slug: 'aeropress-250-ml',
      aliasSlugs: ['aeropress'],
      aliasNames: ['Aeropress'],
      price: '3.00',
      description: 'Brewing 250 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'V60 (250 ml)',
      slug: 'v60-250-ml',
      aliasSlugs: ['hario-v60'],
      aliasNames: ['Hario V60'],
      price: '3.00',
      description: 'Brewing 250 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Clever (250 ml)',
      slug: 'clever-250-ml',
      aliasSlugs: ['clever-dripper'],
      aliasNames: ['Clever Dripper'],
      price: '3.00',
      description: 'Brewing 250 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Chemex (250 ml)',
      slug: 'chemex-250-ml',
      aliasSlugs: ['chemex'],
      aliasNames: ['Chemex'],
      price: '3.00',
      description: 'Brewing 250 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Prensa Francesa (250 ml)',
      slug: 'prensa-francesa-250-ml',
      aliasSlugs: ['prensa-francesa'],
      aliasNames: ['Prensa Francesa'],
      price: '3.00',
      description: 'Brewing 250 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Chemex (500 ml)',
      slug: 'chemex-500-ml',
      price: '5.00',
      description: 'Brewing 500 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'V60 (500 ml)',
      slug: 'v60-500-ml',
      price: '5.00',
      description: 'Brewing 500 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Siphone (500 ml)',
      slug: 'siphone-500-ml',
      aliasSlugs: ['sifon-japones-al-vacio'],
      aliasNames: ['Sifón Japonés al Vacío'],
      price: '5.00',
      description: 'Brewing 500 ml.',
    },
    {
      categorySlug: 'filtrados',
      name: 'Prensa Francesa (500 ml)',
      slug: 'prensa-francesa-500-ml',
      price: '5.00',
      description: 'Brewing 500 ml.',
    },

    {
      categorySlug: 'frias',
      name: 'Frozen Capuccino',
      slug: 'frozen-capuccino',
      price: '3.50',
      description:
        'Utilizamos una extracción doble de espresso y licuamos con hielos leche y jarabe.',
    },
    {
      categorySlug: 'frias',
      name: 'Frozen Mocaccino',
      slug: 'frozen-mocaccino',
      price: '4.00',
      description:
        'Utilizamos una extracción doble de espresso y licuamos con hielos: leche, chocolate Monin y Sarsayacu Amazónico.',
    },
    {
      categorySlug: 'frias',
      name: 'Ice Latte',
      slug: 'ice-latte',
      price: '2.50',
      description:
        'Utilizamos hielos leche jarabe y una extracción doble de espresso con café especial.',
    },
    {
      categorySlug: 'frias',
      name: 'Cold Brew',
      slug: 'cold-brew',
      aliasSlugs: ['cold-brew-ritual-30-horas'],
      aliasNames: ['Cold Brew Ritual (30 Horas)'],
      price: '2.50',
      description:
        'Utilizamos un método de maceración en frío por 30 horas utilizando un café blend de la casa Ritual.',
    },
    {
      categorySlug: 'frias',
      name: 'Agua Mineral',
      slug: 'agua-mineral',
      price: '1.00',
      description: '',
    },
    {
      categorySlug: 'frias',
      name: 'Agua sin Gas',
      slug: 'agua-sin-gas',
      price: '1.00',
      description: '',
    },
    {
      categorySlug: 'frias',
      name: 'Soda Italiana',
      slug: 'soda-italiana',
      price: '3.00',
      description:
        'Sabores: Manzana verde, Mora, Mora azul, Granada, Caramelo salado, Marshmallows tostados, Mango picante y Piña chipotle.',
    },

    {
      categorySlug: 'cocteles',
      name: 'Café Irlandés',
      slug: 'cafe-irlandes',
      price: '8.00',
      description:
        'Es una extracción de un espresso doble más agua caliente, Whisky Irlandés JAMESON, sirope de caramelo, crema de leche batida.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Ice Carajillo',
      slug: 'ice-carajillo',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más Licor 43, y lo batimos en la coctelera.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Fire Carajillo',
      slug: 'fire-carajillo',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más Licor 43 y agua caliente.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Carajillo de Altura',
      slug: 'carajillo-de-altura',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más PU-RO aguardiente premium, y lo batimos en la coctelera.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Espresso Moscow Mule',
      slug: 'espresso-moscow-mule',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más jarabe de jengibre, zumo de limón, vodka neutro Smirnoff, hielos y cerveza de jengibre.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Espresso Martini',
      slug: 'espresso-martini',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más vodka neutro Smirnoff o SKY y jarabe.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Espresso Mai Tai',
      slug: 'espresso-mai-tai',
      price: '7.00',
      description:
        'Utilizamos una extracción doble de espresso, más Ron San Miguel Añejo y Blanco, jugos tropicales y Orgeat Almond de Monin.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Cold Brew Negroni',
      slug: 'cold-brew-negroni',
      price: '8.00',
      description:
        'Utilizamos el Cold Brew de la casa, más Campari, Vermouth Rosso y Bombay Sapphire.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Mojito Espresso',
      slug: 'mojito-espresso',
      price: '4.00',
      description:
        'Utilizamos una extracción simple de espresso, hierba buena o menta fresca, zumo de limón, jarabe, Ron San Miguel Silver, hielos y agua mineral.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Gin Tónic Coffe',
      slug: 'gin-tonic-coffe',
      aliasSlugs: ['gin-tonic-coffee'],
      aliasNames: ['Gin Tónic Coffee'],
      price: '7.00',
      description:
        'Utilizamos una extracción simple de espresso, zumo de limón, Gin Bombay Sapphire, hielos y agua tónica.',
    },
    {
      categorySlug: 'cocteles',
      name: 'Piña Cafeteada',
      slug: 'pina-cafeteada',
      price: '6.00',
      description:
        'Utilizamos nuestro ColdBrew con una maceración de 24 horas, Ron San Miguel blanco, crema de coco y jugo de piña.',
    },
  ],
  // The PDF does not identify eligible drinks. These are data only, NOT assigned/imported as extras.
  unassignedExtras: [
    'Almendra',
    'Macadamia',
    'Caramelo',
    'Carmelo Salado',
    'Crema Irlandesa',
    'Pistacho',
    'Rosas',
    'Avellana',
    'Vainilla Francesa',
    'Marshmallows Tostados',
    'Spicy Honey',
    'Calabaza',
    'Mojito',
    'Flor de Sauco',
    'Amaretto',
    'Coco',
    'Durazno',
  ].map((name) => ({ name, price: '0.75' })),
};
