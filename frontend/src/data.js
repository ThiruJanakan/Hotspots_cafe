import chocolate from './assets/chocolate.png';
import strawberry from './assets/strawberry.png';
import caramel from './assets/caramel.png';
import oreo from './assets/oreo.png';

export const PRODUCTS = [
  {
    id: 1,
    name: 'Chocolate Delight',
    price: 8.50,
    category: 'Classic',
    image: chocolate,
    description: 'Rich dark chocolate elixir with whipped cream.'
  },
  {
    id: 2,
    name: 'Strawberry Blast',
    price: 9.00,
    category: 'Fruit',
    image: strawberry,
    description: 'Fresh field berries blended with creamy vanilla.'
  },
  {
    id: 3,
    name: 'Caramel Crunch',
    price: 9.50,
    category: 'Gourmet',
    image: caramel,
    description: 'Salted caramel swirl with honeycomb pieces.'
  },
  {
    id: 4,
    name: 'Oreo Overload',
    price: 9.50,
    category: 'Gourmet',
    image: oreo,
    description: 'The ultimate cookies and cream experience.'
  }
];

export const TOPPINGS = [
  { id: 't1', name: 'Extra Whipped Cream', price: 0.50 },
  { id: 't2', name: 'Chocolate Chips', price: 0.75 },
  { id: 't3', name: 'Sprinkles', price: 0.25 },
  { id: 't4', name: 'Fresh Berries', price: 1.50 },
  { id: 't5', name: 'Crushed Oreos', price: 1.00 }
];
