
import { Product } from './types';

// Nueva interfaz para agrupar productos
export interface ProductCategory {
  id: string;
  name: string;
  description: string;
  products: Product[];
}

const BEBIDAS_INDIVIDUALES: Product[] = [
  {
    id: 'cerveza',
    name: 'Cerveza artesanal',
    imageUrl: 'https://i.imgur.com/rIaCQC9.jpeg',
    type: 'individual',
    kits: [
      {
        id: 'kit-completo-cerveza',
        name: 'Kit completo',
        description: 'Barril, canilla y balde para hielo. ¡Incluye regalos!',
        imageUrl: 'https://i.imgur.com/es8bYMh.png',
        hasExtraBarrelSelector: false,
        price: 12000,
        yieldInfo: 'Todo listo para servir. Ideal para 15-20 personas.',
      },
      {
        id: 'kit-extra-cerveza',
        name: 'Kit + barril de recambio',
        description: 'Llevate el kit base y sumá barriles de repuesto.',
        imageUrl: 'https://imgur.com/LfBOdL6.jpeg',
        hasExtraBarrelSelector: true,
        price: 12000,
        pricePerExtraBarrel: 7000,
        yieldInfo: 'Kit base + barriles extra (40 pintas c/u).',
      },
      {
        id: 'solo-barril-cerveza',
        name: 'Solo el barril (10L)',
        description: 'Un barril de 10L con nuestra mejor cerveza artesanal.',
        imageUrl: 'https://imgur.com/x9N2mLT.jpeg',
        hasExtraBarrelSelector: false,
        price: 8500,
        yieldInfo: 'Rinde aprox. 20 pintas.',
      },
    ],
  },
];

export const CRAFT_BEER_PRODUCT: Product = BEBIDAS_INDIVIDUALES[0];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
    {
        id: 'individuales',
        name: 'Cerveza Artesanal',
        description: 'Barriles de cerveza artesanal listos para disfrutar en tu evento.',
        products: BEBIDAS_INDIVIDUALES,
    },
];
